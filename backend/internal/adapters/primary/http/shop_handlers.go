package http

import (
	"github.com/gofiber/fiber/v2"

	"shopbot/assets"
	"shopbot/internal/core/domain"
)

// publicProduct hides management-only fields (cost, active flag) from buyers.
type publicProduct struct {
	ID           int64   `json:"id"`
	SKU          string  `json:"sku"`
	Name         string  `json:"name"`
	Description  string  `json:"description"`
	CategoryID   int64   `json:"category_id"`
	CategoryName string  `json:"category_name"`
	Price        float64 `json:"price"`
	Stock        int     `json:"stock"`
	InStock      bool    `json:"in_stock"`
	ImageURL     string  `json:"image_url"`
}

func toPublic(p domain.Product) publicProduct {
	img := p.ImageURL
	if img == "" {
		img = assets.PlaceholderImage
	}
	return publicProduct{p.ID, p.SKU, p.Name, p.Description, p.CategoryID, p.CategoryName, p.Price, p.Stock, p.Stock > 0, img}
}

type authReq struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
	Password string `json:"password"`
}

func (s *Server) register(c *fiber.Ctx) error {
	var r authReq
	if err := bind(c, &r); err != nil {
		return err
	}
	cust, tok, err := s.svc.Auth.Register(c.UserContext(), r.Name, r.Email, r.Phone, r.Password)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"customer": cust, "token": tok})
}

func (s *Server) login(c *fiber.Ctx) error {
	var r authReq
	if err := bind(c, &r); err != nil {
		return err
	}
	cust, tok, err := s.svc.Auth.Login(c.UserContext(), r.Email, r.Password)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"customer": cust, "token": tok})
}

func (s *Server) me(c *fiber.Ctx) error {
	cust, err := s.svc.Auth.Me(c.UserContext(), actorOf(c))
	if err != nil {
		return err
	}
	return c.JSON(cust)
}

func (s *Server) listCategories(c *fiber.Ctx) error {
	cats, err := s.svc.Catalog.ListCategories(c.UserContext())
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(cats)})
}

func productFilter(c *fiber.Ctx) domain.ProductFilter {
	return domain.ProductFilter{
		Query:      c.Query("q"),
		CategoryID: int64(c.QueryInt("category_id")),
		Limit:      c.QueryInt("limit", 20),
		Offset:     c.QueryInt("offset"),
	}
}

func (s *Server) listProducts(c *fiber.Ctx) error {
	items, total, err := s.svc.Catalog.ListProducts(c.UserContext(), domain.Actor{Role: domain.RoleGuest}, productFilter(c))
	if err != nil {
		return err
	}
	out := make([]publicProduct, len(items))
	for i, p := range items {
		out[i] = toPublic(p)
	}
	return c.JSON(fiber.Map{"data": out, "total": total})
}

func (s *Server) getProduct(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	p, err := s.svc.Catalog.GetProduct(c.UserContext(), domain.Actor{Role: domain.RoleGuest}, id)
	if err != nil {
		return err
	}
	return c.JSON(toPublic(*p))
}

type placeOrderReq struct {
	Items           []domain.OrderLine `json:"items"`
	ShippingAddress string             `json:"shipping_address"`
}

func (s *Server) placeOrder(c *fiber.Ctx) error {
	var r placeOrderReq
	if err := bind(c, &r); err != nil {
		return err
	}
	o, err := s.svc.Orders.PlaceOrder(c.UserContext(), actorOf(c), r.Items, r.ShippingAddress)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(o)
}

func (s *Server) myOrders(c *fiber.Ctx) error {
	orders, err := s.svc.Orders.ListMyOrders(c.UserContext(), actorOf(c), c.QueryInt("limit", 20), c.QueryInt("offset"))
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(orders)})
}

func (s *Server) myOrder(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	o, err := s.svc.Orders.GetOrder(c.UserContext(), actorOf(c), id)
	if err != nil {
		return err
	}
	return c.JSON(o)
}

func (s *Server) cancelMyOrder(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	o, err := s.svc.Orders.CancelMyOrder(c.UserContext(), actorOf(c), id)
	if err != nil {
		return err
	}
	return c.JSON(o)
}

type chatReq struct {
	SessionID string `json:"session_id"`
	Message   string `json:"message"`
}

// chat serves both chatbots; the actor (guest/customer/admin) decides what the bot may see.
func (s *Server) chat(c *fiber.Ctx) error {
	var r chatReq
	if err := bind(c, &r); err != nil {
		return err
	}
	actor := actorOf(c)
	resp, err := s.svc.Chat.Chat(c.UserContext(), domain.ChatRequest{SessionID: r.SessionID, Message: r.Message, Actor: actor})
	if err != nil {
		return err
	}
	if !actor.IsAdmin() && resp.SQL != nil {
		// Buyers get the answer, not the query internals.
		resp.SQL = &domain.SQLAnswer{Question: resp.SQL.Question, Result: resp.SQL.Result}
	}
	return c.JSON(resp)
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
