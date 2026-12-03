package sqlite

import (
	"time"

	"shopbot/internal/core/domain"
)

// GORM models live in the adapter so the domain stays free of persistence tags.
// Table and column names are part of the NL2SQL schema (see sql_sandbox.go).

var allModels = []any{
	&categoryModel{}, &productModel{}, &customerModel{}, &authTokenModel{},
	&orderModel{}, &orderItemModel{}, &documentModel{}, &chunkModel{},
	&chatSessionModel{}, &chatMessageModel{},
}

type categoryModel struct {
	ID          int64  `gorm:"primaryKey"`
	Name        string `gorm:"not null;uniqueIndex"`
	Description string `gorm:"not null;default:''"`
}

func (categoryModel) TableName() string { return "categories" }

type productModel struct {
	ID          int64          `gorm:"primaryKey"`
	SKU         string         `gorm:"column:sku;not null;uniqueIndex"`
	Name        string         `gorm:"not null"`
	Description string         `gorm:"not null;default:''"`
	CategoryID  int64          `gorm:"not null;index"`
	Category    *categoryModel `gorm:"foreignKey:CategoryID;constraint:OnDelete:RESTRICT"`
	Price       float64        `gorm:"not null;check:chk_products_price,price >= 0"`
	CostPrice   float64        `gorm:"not null;default:0;check:chk_products_cost,cost_price >= 0"`
	Stock       int            `gorm:"not null;default:0;check:chk_products_stock,stock >= 0"`
	IsActive    bool           `gorm:"not null"` // no default: GORM would skip an explicit false
	ImageURL    string         `gorm:"column:image_url;not null;default:''"`
	CreatedAt   time.Time      `gorm:"not null"`
	UpdatedAt   time.Time      `gorm:"not null"`
}

func (productModel) TableName() string { return "products" }

func (m *productModel) toDomain() domain.Product {
	p := domain.Product{
		ID: m.ID, SKU: m.SKU, Name: m.Name, Description: m.Description, CategoryID: m.CategoryID,
		Price: m.Price, CostPrice: m.CostPrice, Stock: m.Stock, IsActive: m.IsActive, ImageURL: m.ImageURL,
		CreatedAt: m.CreatedAt, UpdatedAt: m.UpdatedAt,
	}
	if m.Category != nil {
		p.CategoryName = m.Category.Name
	}
	return p
}

type customerModel struct {
	ID           int64     `gorm:"primaryKey"`
	Name         string    `gorm:"not null"`
	Email        string    `gorm:"not null;uniqueIndex"`
	Phone        string    `gorm:"not null;default:''"`
	PasswordHash string    `gorm:"not null"`
	CreatedAt    time.Time `gorm:"not null"`
}

func (customerModel) TableName() string { return "customers" }

func (m *customerModel) toDomain() domain.Customer {
	return domain.Customer{ID: m.ID, Name: m.Name, Email: m.Email, Phone: m.Phone, PasswordHash: m.PasswordHash, CreatedAt: m.CreatedAt}
}

type authTokenModel struct {
	Token      string         `gorm:"primaryKey"`
	CustomerID int64          `gorm:"not null;index"`
	Customer   *customerModel `gorm:"foreignKey:CustomerID;constraint:OnDelete:CASCADE"`
	ExpiresAt  time.Time      `gorm:"not null"`
}

func (authTokenModel) TableName() string { return "auth_tokens" }

type orderModel struct {
	ID              int64            `gorm:"primaryKey"`
	CustomerID      int64            `gorm:"not null;index"`
	Customer        *customerModel   `gorm:"foreignKey:CustomerID;constraint:OnDelete:RESTRICT"`
	Status          string           `gorm:"not null;check:chk_orders_status,status IN ('pending','paid','shipped','completed','cancelled')"`
	Total           float64          `gorm:"not null"`
	ShippingAddress string           `gorm:"not null"`
	Items           []orderItemModel `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	CreatedAt       time.Time        `gorm:"not null;index"`
	UpdatedAt       time.Time        `gorm:"not null"`
}

func (orderModel) TableName() string { return "orders" }

func (m *orderModel) toDomain() domain.Order {
	o := domain.Order{
		ID: m.ID, CustomerID: m.CustomerID, Status: domain.OrderStatus(m.Status), Total: m.Total,
		ShippingAddress: m.ShippingAddress, CreatedAt: m.CreatedAt, UpdatedAt: m.UpdatedAt,
	}
	if m.Customer != nil {
		o.CustomerName = m.Customer.Name
	}
	for _, it := range m.Items {
		o.Items = append(o.Items, domain.OrderItem{
			ID: it.ID, OrderID: it.OrderID, ProductID: it.ProductID, ProductName: it.ProductName,
			Quantity: it.Quantity, UnitPrice: it.UnitPrice,
		})
	}
	return o
}

type orderItemModel struct {
	ID          int64         `gorm:"primaryKey"`
	OrderID     int64         `gorm:"not null;index"`
	ProductID   int64         `gorm:"not null;index"`
	Product     *productModel `gorm:"foreignKey:ProductID;constraint:OnDelete:RESTRICT"`
	ProductName string        `gorm:"not null"`
	Quantity    int           `gorm:"not null;check:chk_order_items_qty,quantity > 0"`
	UnitPrice   float64       `gorm:"not null"`
}

func (orderItemModel) TableName() string { return "order_items" }

type documentModel struct {
	ID        int64        `gorm:"primaryKey"`
	Title     string       `gorm:"not null"`
	Content   string       `gorm:"not null"`
	Audience  string       `gorm:"not null;check:chk_documents_audience,audience IN ('public','internal')"`
	Source    string       `gorm:"not null;default:'manual';index"`
	Chunks    []chunkModel `gorm:"foreignKey:DocumentID;constraint:OnDelete:CASCADE"`
	CreatedAt time.Time    `gorm:"not null"`
}

func (documentModel) TableName() string { return "documents" }

type chunkModel struct {
	ID         int64  `gorm:"primaryKey"`
	DocumentID int64  `gorm:"not null;index"`
	ChunkIndex int    `gorm:"not null"`
	Content    string `gorm:"not null"`
	Embedding  []byte `gorm:"not null"` // little-endian float32
	Model      string `gorm:"not null;index"`
}

func (chunkModel) TableName() string { return "document_chunks" }

type chatSessionModel struct {
	ID         string    `gorm:"primaryKey"`
	Role       string    `gorm:"not null"`
	CustomerID int64     `gorm:"not null;default:0"`
	CreatedAt  time.Time `gorm:"not null"`
}

func (chatSessionModel) TableName() string { return "chat_sessions" }

type chatMessageModel struct {
	ID        int64             `gorm:"primaryKey"`
	SessionID string            `gorm:"not null;index"`
	Session   *chatSessionModel `gorm:"foreignKey:SessionID;constraint:OnDelete:CASCADE"`
	Role      string            `gorm:"not null"`
	Content   string            `gorm:"not null"`
	CreatedAt time.Time         `gorm:"not null"`
}

func (chatMessageModel) TableName() string { return "chat_messages" }
