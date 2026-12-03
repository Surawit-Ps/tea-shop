package http

import (
	"io"

	"github.com/gofiber/fiber/v2"

	"shopbot/internal/core/domain"
)

func (s *Server) dashboard(c *fiber.Ctx) error {
	d, err := s.svc.Orders.Dashboard(c.UserContext())
	if err != nil {
		return err
	}
	return c.JSON(d)
}

func (s *Server) createCategory(c *fiber.Ctx) error {
	var cat domain.Category
	if err := bind(c, &cat); err != nil {
		return err
	}
	if err := s.svc.Catalog.CreateCategory(c.UserContext(), &cat); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(cat)
}

func (s *Server) adminListProducts(c *fiber.Ctx) error {
	f := productFilter(c)
	f.IncludeInactive = c.QueryBool("include_inactive", true)
	items, total, err := s.svc.Catalog.ListProducts(c.UserContext(), actorOf(c), f)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(items), "total": total})
}

func (s *Server) adminGetProduct(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	p, err := s.svc.Catalog.GetProduct(c.UserContext(), actorOf(c), id)
	if err != nil {
		return err
	}
	return c.JSON(p)
}

type productReq struct {
	SKU         string  `json:"sku"`
	Name        string  `json:"name"`
	Description string  `json:"description"`
	CategoryID  int64   `json:"category_id"`
	Price       float64 `json:"price"`
	CostPrice   float64 `json:"cost_price"`
	Stock       int     `json:"stock"`
	IsActive    *bool   `json:"is_active"`
	ImageURL    *string `json:"image_url"` // omit on update to keep the current image
}

func (r productReq) toDomain() *domain.Product {
	active := r.IsActive == nil || *r.IsActive
	p := &domain.Product{SKU: r.SKU, Name: r.Name, Description: r.Description, CategoryID: r.CategoryID,
		Price: r.Price, CostPrice: r.CostPrice, Stock: r.Stock, IsActive: active}
	if r.ImageURL != nil {
		p.ImageURL = *r.ImageURL
	}
	return p
}

func (s *Server) createProduct(c *fiber.Ctx) error {
	var r productReq
	if err := bind(c, &r); err != nil {
		return err
	}
	p := r.toDomain()
	if err := s.svc.Catalog.CreateProduct(c.UserContext(), p); err != nil {
		return err
	}
	created, err := s.svc.Catalog.GetProduct(c.UserContext(), actorOf(c), p.ID)
	if err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(created)
}

func (s *Server) updateProduct(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	var r productReq
	if err := bind(c, &r); err != nil {
		return err
	}
	p := r.toDomain()
	p.ID = id
	if r.ImageURL == nil {
		current, err := s.svc.Catalog.GetProduct(c.UserContext(), actorOf(c), id)
		if err != nil {
			return err
		}
		p.ImageURL = current.ImageURL
	}
	if err := s.svc.Catalog.UpdateProduct(c.UserContext(), p); err != nil {
		return err
	}
	updated, err := s.svc.Catalog.GetProduct(c.UserContext(), actorOf(c), id)
	if err != nil {
		return err
	}
	return c.JSON(updated)
}

func (s *Server) deleteProduct(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	if err := s.svc.Catalog.DeleteProduct(c.UserContext(), id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (s *Server) adjustStock(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	var r struct {
		Delta int `json:"delta"`
	}
	if err := bind(c, &r); err != nil {
		return err
	}
	p, err := s.svc.Catalog.AdjustStock(c.UserContext(), id, r.Delta)
	if err != nil {
		return err
	}
	return c.JSON(p)
}

// uploadProductImage accepts multipart/form-data with an "image" file field.
func (s *Server) uploadProductImage(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	fh, err := c.FormFile("image")
	if err != nil {
		return domain.Invalid("multipart field \"image\" is required")
	}
	f, err := fh.Open()
	if err != nil {
		return err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, 5<<20+1))
	if err != nil {
		return err
	}
	p, err := s.svc.Catalog.UploadProductImage(c.UserContext(), id, data)
	if err != nil {
		return err
	}
	return c.JSON(p)
}

func (s *Server) adminListOrders(c *fiber.Ctx) error {
	orders, err := s.svc.Orders.ListOrders(c.UserContext(), domain.OrderFilter{
		CustomerID: int64(c.QueryInt("customer_id")),
		Status:     domain.OrderStatus(c.Query("status")),
		Limit:      c.QueryInt("limit", 20),
		Offset:     c.QueryInt("offset"),
	})
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(orders)})
}

func (s *Server) adminGetOrder(c *fiber.Ctx) error {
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

func (s *Server) updateOrderStatus(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	var r struct {
		Status domain.OrderStatus `json:"status"`
	}
	if err := bind(c, &r); err != nil {
		return err
	}
	o, err := s.svc.Orders.UpdateStatus(c.UserContext(), id, r.Status)
	if err != nil {
		return err
	}
	return c.JSON(o)
}

func (s *Server) listCustomers(c *fiber.Ctx) error {
	cs, err := s.svc.Orders.ListCustomers(c.UserContext(), c.QueryInt("limit", 20), c.QueryInt("offset"))
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(cs)})
}

func (s *Server) listDocuments(c *fiber.Ctx) error {
	docs, err := s.svc.Knowledge.ListDocuments(c.UserContext())
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(docs)})
}

func (s *Server) addDocument(c *fiber.Ctx) error {
	var d domain.Document
	if err := bind(c, &d); err != nil {
		return err
	}
	d.ID, d.Source = 0, "manual"
	if err := s.svc.Knowledge.AddDocument(c.UserContext(), &d); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(d)
}

func (s *Server) deleteDocument(c *fiber.Ctx) error {
	id, err := idParam(c)
	if err != nil {
		return err
	}
	if err := s.svc.Knowledge.DeleteDocument(c.UserContext(), id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (s *Server) reindex(c *fiber.Ctx) error {
	n, err := s.svc.Knowledge.Reindex(c.UserContext())
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"reindexed_documents": n})
}

func (s *Server) searchKnowledge(c *fiber.Ctx) error {
	var r struct {
		Query string `json:"query"`
		TopK  int    `json:"top_k"`
	}
	if err := bind(c, &r); err != nil {
		return err
	}
	hits, err := s.svc.Knowledge.Search(c.UserContext(), actorOf(c), r.Query, r.TopK)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"data": nonNil(hits)})
}

func (s *Server) nl2sql(c *fiber.Ctx) error {
	var r struct {
		Question string `json:"question"`
	}
	if err := bind(c, &r); err != nil {
		return err
	}
	ans, err := s.svc.NL2SQL.Ask(c.UserContext(), actorOf(c), r.Question, nil, nil)
	if err != nil {
		return err
	}
	return c.JSON(ans)
}
