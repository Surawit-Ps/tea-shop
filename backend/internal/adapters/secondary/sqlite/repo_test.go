package sqlite

import (
	"context"
	"errors"
	"io/fs"
	"strings"
	"testing"
	"time"

	"shopbot/assets"
	"shopbot/internal/core/domain"
)

func TestSeedProductsHaveBundledImages(t *testing.T) {
	db := newTestDB(t)
	list, total, err := NewProductRepo(db).List(context.Background(), domain.ProductFilter{IncludeInactive: true, Limit: 1000})
	if err != nil {
		t.Fatal(err)
	}
	if total < 30 {
		t.Fatalf("expected a full demo catalog, got %d products", total)
	}
	for _, p := range list {
		name, ok := strings.CutPrefix(p.ImageURL, "/static/products/")
		if !ok {
			t.Fatalf("%s: unexpected image_url %q", p.SKU, p.ImageURL)
		}
		if _, err := fs.Stat(assets.Products, "products/"+name); err != nil {
			t.Errorf("%s: image %s is missing from assets: %v", p.SKU, name, err)
		}
	}
}

func TestProductUpdateWritesZeroValues(t *testing.T) {
	db := newTestDB(t)
	repo := NewProductRepo(db)
	ctx := context.Background()

	p, err := repo.GetByID(ctx, 1)
	if err != nil {
		t.Fatal(err)
	}
	p.Stock, p.IsActive, p.CostPrice = 0, false, 0
	if err := repo.Update(ctx, p); err != nil {
		t.Fatal(err)
	}
	got, _ := repo.GetByID(ctx, 1)
	if got.Stock != 0 || got.IsActive || got.CostPrice != 0 {
		t.Fatalf("zero values not persisted: %+v", got)
	}
	if got.CategoryName == "" {
		t.Fatal("category not preloaded")
	}

	np := &domain.Product{SKU: "NEW-1", Name: "n", CategoryID: 1, Price: 10, IsActive: false}
	if err := repo.Create(ctx, np); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.GetByID(ctx, np.ID); got.IsActive {
		t.Fatal("created inactive product came back active")
	}
	if err := repo.Create(ctx, &domain.Product{SKU: "NEW-1", Name: "dup", CategoryID: 1}); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("want ErrConflict for duplicate sku, got %v", err)
	}
}

func TestOrderCreateAndCancelRestocks(t *testing.T) {
	db := newTestDB(t)
	products, orders := NewProductRepo(db), NewOrderRepo(db)
	ctx := context.Background()

	before, _ := products.GetByID(ctx, 3)
	o, err := orders.Create(ctx, 1, []domain.OrderLine{{ProductID: 3, Quantity: 4}}, "addr")
	if err != nil {
		t.Fatal(err)
	}
	if len(o.Items) != 1 || o.Total != 4*before.Price || o.CustomerName == "" {
		t.Fatalf("unexpected order: %+v", o)
	}
	if time.Since(o.CreatedAt) > time.Minute {
		t.Fatalf("bad created_at: %v", o.CreatedAt)
	}
	mid, _ := products.GetByID(ctx, 3)
	if mid.Stock != before.Stock-4 {
		t.Fatalf("stock %d, want %d", mid.Stock, before.Stock-4)
	}
	if err := orders.UpdateStatus(ctx, o.ID, domain.OrderCancelled); err != nil {
		t.Fatal(err)
	}
	after, _ := products.GetByID(ctx, 3)
	if after.Stock != before.Stock {
		t.Fatalf("stock after cancel %d, want %d", after.Stock, before.Stock)
	}
	if _, err := orders.Create(ctx, 1, []domain.OrderLine{{ProductID: 13, Quantity: 1}}, "addr"); !errors.Is(err, domain.ErrInsufficientStock) {
		t.Fatalf("want ErrInsufficientStock, got %v", err)
	}
	d, err := orders.Dashboard(ctx, 10)
	if err != nil {
		t.Fatal(err)
	}
	if d.TotalRevenue <= 0 || len(d.TopProducts) == 0 || len(d.LowStock) == 0 || d.OrdersLast30d == 0 {
		t.Fatalf("dashboard looks empty: %+v", d)
	}
}

func TestDocumentsAndChunks(t *testing.T) {
	db := newTestDB(t)
	repo := NewDocumentRepo(db)
	ctx := context.Background()
	d := &domain.Document{Title: "t", Content: "c", Audience: domain.AudienceInternal, Source: "manual"}
	chunks := []domain.Chunk{{Index: 0, Content: "a", Embedding: []float32{1, 0}}, {Index: 1, Content: "b", Embedding: []float32{0, 1}}}
	if err := repo.Create(ctx, d, chunks, "m"); err != nil {
		t.Fatal(err)
	}
	list, err := repo.List(ctx)
	if err != nil || len(list) != 1 || list[0].Chunks != 2 || list[0].Title != "t" || list[0].Audience != domain.AudienceInternal {
		t.Fatalf("list = %+v, %v", list, err)
	}
	hits, _ := repo.Search(ctx, []float32{0, 1}, []domain.Audience{domain.AudiencePublic}, "m", 5)
	if len(hits) != 0 {
		t.Fatal("public search returned an internal chunk")
	}
	hits, _ = repo.Search(ctx, []float32{0, 1}, []domain.Audience{domain.AudienceInternal}, "m", 5)
	if len(hits) != 2 || hits[0].Content != "b" {
		t.Fatalf("hits = %+v", hits)
	}
	if err := repo.Delete(ctx, d.ID); err != nil {
		t.Fatal(err)
	}
	if n, _ := repo.CountChunks(ctx, "m"); n != 0 {
		t.Fatalf("chunks not cascaded: %d left", n)
	}
}
