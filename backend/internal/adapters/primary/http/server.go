// Package http is the primary (driving) adapter: a Fiber REST API for the storefront
// (/api/v1) and the management back office (/api/v1/admin).
package http

import (
	"crypto/subtle"
	"errors"
	"io/fs"
	"log/slog"
	nethttp "net/http"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/filesystem"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"

	"shopbot/assets"
	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

type Services struct {
	Auth      ports.AuthService
	Catalog   ports.CatalogService
	Orders    ports.OrderService
	Knowledge ports.KnowledgeService
	NL2SQL    ports.NL2SQLService
	Chat      ports.ChatService
}

type Server struct {
	app  *fiber.App
	svc  Services
	opts Options
}

type Options struct {
	AdminKey  string
	UploadDir string // served at /uploads (local ImageStorage)
}

func NewServer(svc Services, opts Options) *Server {
	app := fiber.New(fiber.Config{
		AppName:      "shopbot",
		ErrorHandler: errorHandler,
		BodyLimit:    6 << 20, // room for a 5 MB image upload
	})
	app.Use(recover.New(), logger.New(), cors.New())

	s := &Server{app: app, svc: svc, opts: opts}
	s.routes()
	return s
}

func (s *Server) Listen(addr string) error { return s.app.Listen(addr) }
func (s *Server) Shutdown() error          { return s.app.Shutdown() }
func (s *Server) App() *fiber.App          { return s.app }

func (s *Server) routes() {
	s.app.Get("/healthz", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"status": "ok"}) })

	// Product images: bundled demo illustrations and uploaded photos.
	products, _ := fs.Sub(assets.Products, "products")
	s.app.Use("/static/products", filesystem.New(filesystem.Config{Root: nethttp.FS(products), MaxAge: 86400}))
	if s.opts.UploadDir != "" {
		s.app.Static("/uploads", s.opts.UploadDir, fiber.Static{MaxAge: 86400})
	}

	api := s.app.Group("/api/v1", s.identify)

	// --- storefront (buyer side) ---
	api.Post("/auth/register", s.register)
	api.Post("/auth/login", s.login)
	api.Get("/me", s.requireCustomer, s.me)

	api.Get("/categories", s.listCategories)
	api.Get("/products", s.listProducts)
	api.Get("/products/:id", s.getProduct)

	api.Post("/orders", s.requireCustomer, s.placeOrder)
	api.Get("/orders", s.requireCustomer, s.myOrders)
	api.Get("/orders/:id", s.requireCustomer, s.myOrder)
	api.Post("/orders/:id/cancel", s.requireCustomer, s.cancelMyOrder)

	api.Post("/chat", s.chat) // guests and logged-in customers

	// --- back office (management side) ---
	admin := api.Group("/admin", s.requireAdmin)
	admin.Get("/dashboard", s.dashboard)

	admin.Get("/categories", s.listCategories)
	admin.Post("/categories", s.createCategory)
	admin.Get("/products", s.adminListProducts)
	admin.Get("/products/:id", s.adminGetProduct)
	admin.Post("/products", s.createProduct)
	admin.Put("/products/:id", s.updateProduct)
	admin.Delete("/products/:id", s.deleteProduct)
	admin.Patch("/products/:id/stock", s.adjustStock)
	admin.Post("/products/:id/image", s.uploadProductImage)

	admin.Get("/orders", s.adminListOrders)
	admin.Get("/orders/:id", s.adminGetOrder)
	admin.Patch("/orders/:id/status", s.updateOrderStatus)
	admin.Get("/customers", s.listCustomers)

	admin.Get("/knowledge/documents", s.listDocuments)
	admin.Post("/knowledge/documents", s.addDocument)
	admin.Delete("/knowledge/documents/:id", s.deleteDocument)
	admin.Post("/knowledge/reindex", s.reindex)
	admin.Post("/knowledge/search", s.searchKnowledge)

	admin.Post("/nl2sql", s.nl2sql)
	admin.Post("/chat", s.chat)
}

const actorKey = "actor"

// identify attaches the caller: admin (X-Admin-Key), customer (Bearer token) or guest.
func (s *Server) identify(c *fiber.Ctx) error {
	actor := domain.Actor{Role: domain.RoleGuest}
	if key := c.Get("X-Admin-Key"); key != "" {
		if subtle.ConstantTimeCompare([]byte(key), []byte(s.opts.AdminKey)) != 1 {
			return domain.ErrUnauthorized
		}
		actor = domain.Actor{Role: domain.RoleAdmin}
	} else if tok, ok := strings.CutPrefix(c.Get(fiber.HeaderAuthorization), "Bearer "); ok && tok != "" {
		a, err := s.svc.Auth.Authenticate(c.UserContext(), tok)
		if err != nil {
			return domain.ErrUnauthorized
		}
		actor = a
	}
	c.Locals(actorKey, actor)
	return c.Next()
}

func actorOf(c *fiber.Ctx) domain.Actor {
	a, _ := c.Locals(actorKey).(domain.Actor)
	return a
}

func (s *Server) requireCustomer(c *fiber.Ctx) error {
	if actorOf(c).Role != domain.RoleCustomer {
		return domain.ErrUnauthorized
	}
	return c.Next()
}

func (s *Server) requireAdmin(c *fiber.Ctx) error {
	if !actorOf(c).IsAdmin() {
		return domain.ErrUnauthorized
	}
	return c.Next()
}

func errorHandler(c *fiber.Ctx, err error) error {
	code := fiber.StatusInternalServerError
	var fe *fiber.Error
	switch {
	case errors.As(err, &fe):
		code = fe.Code
	case errors.Is(err, domain.ErrNotFound):
		code = fiber.StatusNotFound
	case errors.Is(err, domain.ErrInvalidInput), errors.Is(err, domain.ErrUnsafeSQL):
		code = fiber.StatusBadRequest
	case errors.Is(err, domain.ErrInsufficientStock), errors.Is(err, domain.ErrConflict):
		code = fiber.StatusConflict
	case errors.Is(err, domain.ErrUnauthorized):
		code = fiber.StatusUnauthorized
	case errors.Is(err, domain.ErrForbidden):
		code = fiber.StatusForbidden
	case errors.Is(err, domain.ErrLLMUnavailable):
		code = fiber.StatusServiceUnavailable
	}
	msg := err.Error()
	if code == fiber.StatusInternalServerError {
		slog.Error("request failed", "path", c.Path(), "err", err)
		msg = "internal server error"
	}
	return c.Status(code).JSON(fiber.Map{"error": msg})
}

func idParam(c *fiber.Ctx) (int64, error) {
	id, err := c.ParamsInt("id")
	if err != nil || id <= 0 {
		return 0, domain.Invalid("invalid id")
	}
	return int64(id), nil
}

func bind(c *fiber.Ctx, v any) error {
	if err := c.BodyParser(v); err != nil {
		return domain.Invalid("invalid request body")
	}
	return nil
}
