package ports

import (
	"context"

	"shopbot/internal/core/domain"
)

// Inbound ports: use cases driven by primary adapters (HTTP).

type AuthService interface {
	Register(ctx context.Context, name, email, phone, password string) (*domain.Customer, string, error)
	Login(ctx context.Context, email, password string) (*domain.Customer, string, error)
	Authenticate(ctx context.Context, token string) (domain.Actor, error)
	Me(ctx context.Context, actor domain.Actor) (*domain.Customer, error)
}

type CatalogService interface {
	ListCategories(ctx context.Context) ([]domain.Category, error)
	ListProducts(ctx context.Context, actor domain.Actor, f domain.ProductFilter) ([]domain.Product, int, error)
	GetProduct(ctx context.Context, actor domain.Actor, id int64) (*domain.Product, error)

	// management side
	CreateCategory(ctx context.Context, c *domain.Category) error
	CreateProduct(ctx context.Context, p *domain.Product) error
	UpdateProduct(ctx context.Context, p *domain.Product) error
	DeleteProduct(ctx context.Context, id int64) error
	AdjustStock(ctx context.Context, id int64, delta int) (*domain.Product, error)
	UploadProductImage(ctx context.Context, id int64, data []byte) (*domain.Product, error)
}

type OrderService interface {
	PlaceOrder(ctx context.Context, actor domain.Actor, lines []domain.OrderLine, address string) (*domain.Order, error)
	ListMyOrders(ctx context.Context, actor domain.Actor, limit, offset int) ([]domain.Order, error)
	GetOrder(ctx context.Context, actor domain.Actor, id int64) (*domain.Order, error)
	CancelMyOrder(ctx context.Context, actor domain.Actor, id int64) (*domain.Order, error)

	// management side
	ListOrders(ctx context.Context, f domain.OrderFilter) ([]domain.Order, error)
	UpdateStatus(ctx context.Context, id int64, status domain.OrderStatus) (*domain.Order, error)
	ListCustomers(ctx context.Context, limit, offset int) ([]domain.Customer, error)
	Dashboard(ctx context.Context) (*domain.Dashboard, error)
}

type KnowledgeService interface {
	AddDocument(ctx context.Context, d *domain.Document) error
	ListDocuments(ctx context.Context) ([]domain.Document, error)
	DeleteDocument(ctx context.Context, id int64) error
	Reindex(ctx context.Context) (int, error)
	IndexProduct(ctx context.Context, p *domain.Product) error
	RemoveProduct(ctx context.Context, productID int64) error
	Search(ctx context.Context, actor domain.Actor, query string, topK int) ([]domain.ScoredChunk, error)
}

type NL2SQLService interface {
	// Ask turns a question into SQL and runs it. hints (optional) are products that RAG found
	// relevant; the model may use their ids but is told to ignore them when they don't fit.
	Ask(ctx context.Context, actor domain.Actor, question string, history []domain.Message, hints []domain.ProductHint) (*domain.SQLAnswer, error)
}

type ChatService interface {
	Chat(ctx context.Context, req domain.ChatRequest) (*domain.ChatResponse, error)
}
