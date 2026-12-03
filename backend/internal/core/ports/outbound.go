// Package ports declares the boundaries of the hexagon.
// Outbound ports (this file) are implemented by secondary adapters (SQLite, LLM).
package ports

import (
	"context"
	"time"

	"shopbot/internal/core/domain"
)

type CategoryRepository interface {
	List(ctx context.Context) ([]domain.Category, error)
	Create(ctx context.Context, c *domain.Category) error
}

type ProductRepository interface {
	List(ctx context.Context, f domain.ProductFilter) ([]domain.Product, int, error)
	GetByID(ctx context.Context, id int64) (*domain.Product, error)
	Create(ctx context.Context, p *domain.Product) error
	Update(ctx context.Context, p *domain.Product) error
	Delete(ctx context.Context, id int64) error
	AdjustStock(ctx context.Context, id int64, delta int) (*domain.Product, error)
	SetImage(ctx context.Context, id int64, url string) error
}

type CustomerRepository interface {
	Create(ctx context.Context, c *domain.Customer) error
	GetByEmail(ctx context.Context, email string) (*domain.Customer, error)
	GetByID(ctx context.Context, id int64) (*domain.Customer, error)
	List(ctx context.Context, limit, offset int) ([]domain.Customer, error)
}

type TokenRepository interface {
	Save(ctx context.Context, token string, customerID int64, expiresAt time.Time) error
	CustomerID(ctx context.Context, token string) (int64, error)
}

type OrderRepository interface {
	// Create stores the order and decrements stock atomically.
	Create(ctx context.Context, customerID int64, lines []domain.OrderLine, address string) (*domain.Order, error)
	GetByID(ctx context.Context, id int64) (*domain.Order, error)
	List(ctx context.Context, f domain.OrderFilter) ([]domain.Order, error)
	// UpdateStatus changes the status; cancelling returns items to stock.
	UpdateStatus(ctx context.Context, id int64, status domain.OrderStatus) error
	Dashboard(ctx context.Context, lowStock int) (*domain.Dashboard, error)
}

type DocumentRepository interface {
	Create(ctx context.Context, d *domain.Document, chunks []domain.Chunk, model string) error
	List(ctx context.Context) ([]domain.Document, error)
	GetBySource(ctx context.Context, source string) (*domain.Document, error)
	All(ctx context.Context) ([]domain.Document, error)
	Delete(ctx context.Context, id int64) error
	ReplaceChunks(ctx context.Context, docID int64, chunks []domain.Chunk, model string) error
	CountChunks(ctx context.Context, model string) (int, error)
	// Search returns the topK chunks closest to the query vector.
	Search(ctx context.Context, query []float32, audiences []domain.Audience, model string, topK int) ([]domain.ScoredChunk, error)
}

type ChatRepository interface {
	EnsureSession(ctx context.Context, id string, actor domain.Actor) error
	Append(ctx context.Context, sessionID string, msgs ...domain.Message) error
	Recent(ctx context.Context, sessionID string, limit int) ([]domain.Message, error)
}

// SQLSandbox runs model-generated read-only SQL inside a role-scoped view of the database.
type SQLSandbox interface {
	// Schema describes the tables the actor may query (fed to the LLM).
	Schema(actor domain.Actor) string
	// Execute validates and runs a SELECT for the actor.
	Execute(ctx context.Context, actor domain.Actor, query string) (*domain.QueryResult, error)
}

// LLM is a chat-completion model.
type LLM interface {
	Complete(ctx context.Context, msgs []domain.Message, opts CompletionOptions) (string, error)
	Available() bool
}

type CompletionOptions struct {
	Temperature float64
	JSON        bool
	MaxTokens   int
}

// Embedder turns text into vectors.
type Embedder interface {
	Embed(ctx context.Context, texts []string) ([][]float32, error)
	Model() string
}

// ImageStorage stores uploaded images and returns their public URL.
type ImageStorage interface {
	Save(ctx context.Context, key, contentType string, data []byte) (url string, err error)
	// Delete removes an image previously returned by Save; URLs it does not own are ignored.
	Delete(ctx context.Context, url string) error
}
