package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"log/slog"
	"net/http"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

const maxImageBytes = 5 << 20

// allowedImageTypes maps sniffed content types to file extensions.
var allowedImageTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
	"image/gif":  ".gif",
}

type catalogService struct {
	categories ports.CategoryRepository
	products   ports.ProductRepository
	knowledge  ports.KnowledgeService
	images     ports.ImageStorage
}

func NewCatalogService(c ports.CategoryRepository, p ports.ProductRepository, k ports.KnowledgeService, img ports.ImageStorage) ports.CatalogService {
	return &catalogService{categories: c, products: p, knowledge: k, images: img}
}

func (s *catalogService) ListCategories(ctx context.Context) ([]domain.Category, error) {
	return s.categories.List(ctx)
}

func (s *catalogService) ListProducts(ctx context.Context, actor domain.Actor, f domain.ProductFilter) ([]domain.Product, int, error) {
	if !actor.IsAdmin() {
		f.IncludeInactive = false
	}
	f.Limit, f.Offset = page(f.Limit, f.Offset)
	return s.products.List(ctx, f)
}

func (s *catalogService) GetProduct(ctx context.Context, actor domain.Actor, id int64) (*domain.Product, error) {
	p, err := s.products.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !p.IsActive && !actor.IsAdmin() {
		return nil, domain.ErrNotFound
	}
	return p, nil
}

func (s *catalogService) CreateCategory(ctx context.Context, c *domain.Category) error {
	if c.Name == "" {
		return domain.Invalid("name is required")
	}
	return s.categories.Create(ctx, c)
}

func (s *catalogService) CreateProduct(ctx context.Context, p *domain.Product) error {
	if err := p.Validate(); err != nil {
		return err
	}
	if err := s.products.Create(ctx, p); err != nil {
		return err
	}
	s.reindex(ctx, p.ID)
	return nil
}

func (s *catalogService) UpdateProduct(ctx context.Context, p *domain.Product) error {
	if err := p.Validate(); err != nil {
		return err
	}
	if err := s.products.Update(ctx, p); err != nil {
		return err
	}
	s.reindex(ctx, p.ID)
	return nil
}

func (s *catalogService) DeleteProduct(ctx context.Context, id int64) error {
	if err := s.products.Delete(ctx, id); err != nil {
		return err
	}
	if err := s.knowledge.RemoveProduct(ctx, id); err != nil {
		slog.Warn("remove product from knowledge base", "product_id", id, "err", err)
	}
	return nil
}

func (s *catalogService) AdjustStock(ctx context.Context, id int64, delta int) (*domain.Product, error) {
	return s.products.AdjustStock(ctx, id, delta)
}

// UploadProductImage stores a new product photo and replaces the old one.
// The type is sniffed from the bytes, not trusted from the client.
func (s *catalogService) UploadProductImage(ctx context.Context, id int64, data []byte) (*domain.Product, error) {
	if len(data) == 0 {
		return nil, domain.Invalid("image is empty")
	}
	if len(data) > maxImageBytes {
		return nil, domain.Invalid("image must be at most %d MB", maxImageBytes>>20)
	}
	ctype := http.DetectContentType(data)
	ext, ok := allowedImageTypes[ctype]
	if !ok {
		return nil, domain.Invalid("unsupported image type %s (use jpeg, png, webp or gif)", ctype)
	}
	p, err := s.products.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	rnd := make([]byte, 6)
	_, _ = rand.Read(rnd)
	url, err := s.images.Save(ctx, fmt.Sprintf("products/%d-%s%s", id, hex.EncodeToString(rnd), ext), ctype, data)
	if err != nil {
		return nil, err
	}
	if err := s.products.SetImage(ctx, id, url); err != nil {
		_ = s.images.Delete(ctx, url)
		return nil, err
	}
	if p.ImageURL != "" {
		if err := s.images.Delete(ctx, p.ImageURL); err != nil {
			slog.Warn("delete old product image", "url", p.ImageURL, "err", err)
		}
	}
	return s.products.GetByID(ctx, id)
}

// reindex keeps the RAG knowledge base in sync with the catalog. Failures are
// logged rather than returned: the catalog write already succeeded.
func (s *catalogService) reindex(ctx context.Context, id int64) {
	p, err := s.products.GetByID(ctx, id)
	if err == nil {
		err = s.knowledge.IndexProduct(ctx, p)
	}
	if err != nil {
		slog.Warn("index product into knowledge base", "product_id", id, "err", err)
	}
}

func page(limit, offset int) (int, int) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}
	return limit, offset
}
