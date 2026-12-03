package domain

import "time"

// Category groups products in the catalog.
type Category struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

// Product is an item sold by the shop.
type Product struct {
	ID           int64     `json:"id"`
	SKU          string    `json:"sku"`
	Name         string    `json:"name"`
	Description  string    `json:"description"`
	CategoryID   int64     `json:"category_id"`
	CategoryName string    `json:"category_name,omitempty"`
	Price        float64   `json:"price"`
	CostPrice    float64   `json:"cost_price"`
	Stock        int       `json:"stock"`
	IsActive     bool      `json:"is_active"`
	ImageURL     string    `json:"image_url"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// Validate checks the invariants of a product.
func (p *Product) Validate() error {
	switch {
	case p.Name == "":
		return Invalid("name is required")
	case p.SKU == "":
		return Invalid("sku is required")
	case p.Price < 0 || p.CostPrice < 0:
		return Invalid("price must not be negative")
	case p.Stock < 0:
		return Invalid("stock must not be negative")
	case p.CategoryID <= 0:
		return Invalid("category_id is required")
	}
	return nil
}

// ProductFilter narrows product listings.
type ProductFilter struct {
	Query           string
	CategoryID      int64
	IncludeInactive bool
	Limit           int
	Offset          int
}
