package sqlite

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"shopbot/internal/core/domain"
)

type OrderRepo struct{ db *gorm.DB }

func NewOrderRepo(db *DB) *OrderRepo { return &OrderRepo{db: db.RW} }

var revenueStatuses = []string{string(domain.OrderPaid), string(domain.OrderShipped), string(domain.OrderCompleted)}

func (r *OrderRepo) Create(ctx context.Context, customerID int64, lines []domain.OrderLine, address string) (*domain.Order, error) {
	order := orderModel{CustomerID: customerID, Status: string(domain.OrderPending), ShippingAddress: address}
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, l := range lines {
			var p productModel
			err := tx.Select("id", "name", "price", "is_active").First(&p, l.ProductID).Error
			if errors.Is(err, gorm.ErrRecordNotFound) || (err == nil && !p.IsActive) {
				return domain.Invalid("product %d does not exist", l.ProductID)
			}
			if err != nil {
				return err
			}
			// Conditional decrement keeps stock consistent without a separate read-check.
			res := tx.Model(&productModel{}).Where("id = ? AND stock >= ?", l.ProductID, l.Quantity).
				Update("stock", gorm.Expr("stock - ?", l.Quantity))
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return fmt.Errorf("%w: %s", domain.ErrInsufficientStock, p.Name)
			}
			order.Items = append(order.Items, orderItemModel{ProductID: p.ID, ProductName: p.Name, Quantity: l.Quantity, UnitPrice: p.Price})
			order.Total += p.Price * float64(l.Quantity)
		}
		return tx.Create(&order).Error // also inserts Items
	})
	if err != nil {
		return nil, err
	}
	return r.GetByID(ctx, order.ID)
}

func (r *OrderRepo) withDetails(ctx context.Context) *gorm.DB {
	return r.db.WithContext(ctx).
		Preload("Customer", func(db *gorm.DB) *gorm.DB { return db.Select("id", "name") }).
		Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("id") })
}

func (r *OrderRepo) GetByID(ctx context.Context, id int64) (*domain.Order, error) {
	var m orderModel
	if err := r.withDetails(ctx).First(&m, id).Error; err != nil {
		return nil, notFound(err)
	}
	o := m.toDomain()
	return &o, nil
}

func (r *OrderRepo) List(ctx context.Context, f domain.OrderFilter) ([]domain.Order, error) {
	q := r.withDetails(ctx)
	if f.CustomerID > 0 {
		q = q.Where("customer_id = ?", f.CustomerID)
	}
	if f.Status != "" {
		q = q.Where("status = ?", f.Status)
	}
	var ms []orderModel
	if err := q.Order("created_at DESC, id DESC").Limit(f.Limit).Offset(f.Offset).Find(&ms).Error; err != nil {
		return nil, err
	}
	out := make([]domain.Order, len(ms))
	for i := range ms {
		out[i] = ms[i].toDomain()
	}
	return out, nil
}

func (r *OrderRepo) UpdateStatus(ctx context.Context, id int64, status domain.OrderStatus) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := mustAffect(tx.Model(&orderModel{ID: id}).Update("status", string(status))); err != nil {
			return err
		}
		if status != domain.OrderCancelled {
			return nil
		}
		// Return the items to stock.
		var items []orderItemModel
		if err := tx.Where("order_id = ?", id).Find(&items).Error; err != nil {
			return err
		}
		for _, it := range items {
			if err := tx.Model(&productModel{}).Where("id = ?", it.ProductID).
				Update("stock", gorm.Expr("stock + ?", it.Quantity)).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *OrderRepo) Dashboard(ctx context.Context, lowStock int) (*domain.Dashboard, error) {
	db := r.db.WithContext(ctx)
	d := &domain.Dashboard{OrdersByStatus: map[string]int{}, LowStockLimit: lowStock}
	paid := db.Model(&orderModel{}).Where("status IN ?", revenueStatuses).Session(&gorm.Session{}) // reusable chain

	var all struct{ Sum float64 }
	if err := paid.Select("COALESCE(SUM(total),0) AS sum").Scan(&all).Error; err != nil {
		return nil, err
	}
	d.TotalRevenue = all.Sum

	var recent struct {
		Sum   float64
		Count int
	}
	if err := paid.Where("created_at >= ?", time.Now().UTC().AddDate(0, 0, -30)).
		Select("COALESCE(SUM(total),0) AS sum, COUNT(*) AS count").Scan(&recent).Error; err != nil {
		return nil, err
	}
	d.RevenueLast30d, d.OrdersLast30d = recent.Sum, recent.Count

	var customers int64
	if err := db.Model(&customerModel{}).Count(&customers).Error; err != nil {
		return nil, err
	}
	d.TotalCustomers = int(customers)

	var byStatus []struct {
		Status string
		N      int
	}
	if err := db.Model(&orderModel{}).Select("status, COUNT(*) AS n").Group("status").Scan(&byStatus).Error; err != nil {
		return nil, err
	}
	for _, s := range byStatus {
		d.OrdersByStatus[s.Status] = s.N
	}

	if err := db.Table("order_items AS oi").
		Select("oi.product_id, oi.product_name AS name, SUM(oi.quantity) AS quantity, SUM(oi.quantity * oi.unit_price) AS revenue").
		Joins("JOIN orders o ON o.id = oi.order_id").
		Where("o.status IN ?", revenueStatuses).
		Group("oi.product_id, oi.product_name").Order("quantity DESC").Limit(5).
		Scan(&d.TopProducts).Error; err != nil {
		return nil, err
	}

	var low []productModel
	if err := db.Preload("Category").Where("is_active = ? AND stock <= ?", true, lowStock).Order("stock").Find(&low).Error; err != nil {
		return nil, err
	}
	d.LowStock = productsToDomain(low)
	return d, nil
}
