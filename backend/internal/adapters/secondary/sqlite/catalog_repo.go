package sqlite

import (
	"context"
	"strings"

	"gorm.io/gorm"

	"shopbot/internal/core/domain"
)

type CategoryRepo struct{ db *gorm.DB }

func NewCategoryRepo(db *DB) *CategoryRepo { return &CategoryRepo{db: db.RW} }

func (r *CategoryRepo) List(ctx context.Context) ([]domain.Category, error) {
	var ms []categoryModel
	if err := r.db.WithContext(ctx).Order("name").Find(&ms).Error; err != nil {
		return nil, err
	}
	out := make([]domain.Category, len(ms))
	for i, m := range ms {
		out[i] = domain.Category{ID: m.ID, Name: m.Name, Description: m.Description}
	}
	return out, nil
}

func (r *CategoryRepo) Create(ctx context.Context, c *domain.Category) error {
	m := categoryModel{Name: c.Name, Description: c.Description}
	if err := r.db.WithContext(ctx).Create(&m).Error; err != nil {
		return uniqueErr(err, "category")
	}
	c.ID = m.ID
	return nil
}

type ProductRepo struct{ db *gorm.DB }

func NewProductRepo(db *DB) *ProductRepo { return &ProductRepo{db: db.RW} }

var productWritable = []string{"sku", "name", "description", "category_id", "price", "cost_price", "stock", "is_active", "image_url", "updated_at"}

func (r *ProductRepo) List(ctx context.Context, f domain.ProductFilter) ([]domain.Product, int, error) {
	q := r.db.WithContext(ctx).Model(&productModel{})
	if !f.IncludeInactive {
		q = q.Where("is_active = ?", true)
	}
	if f.CategoryID > 0 {
		q = q.Where("category_id = ?", f.CategoryID)
	}
	if s := strings.TrimSpace(f.Query); s != "" {
		like := "%" + s + "%"
		q = q.Where("name LIKE ? OR description LIKE ? OR sku LIKE ?", like, like, like)
	}
	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var ms []productModel
	if err := q.Preload("Category").Order("id").Limit(f.Limit).Offset(f.Offset).Find(&ms).Error; err != nil {
		return nil, 0, err
	}
	return productsToDomain(ms), int(total), nil
}

func productsToDomain(ms []productModel) []domain.Product {
	out := make([]domain.Product, len(ms))
	for i := range ms {
		out[i] = ms[i].toDomain()
	}
	return out
}

func (r *ProductRepo) GetByID(ctx context.Context, id int64) (*domain.Product, error) {
	var m productModel
	if err := r.db.WithContext(ctx).Preload("Category").First(&m, id).Error; err != nil {
		return nil, notFound(err)
	}
	p := m.toDomain()
	return &p, nil
}

func (r *ProductRepo) Create(ctx context.Context, p *domain.Product) error {
	m := productModel{SKU: p.SKU, Name: p.Name, Description: p.Description, CategoryID: p.CategoryID,
		Price: p.Price, CostPrice: p.CostPrice, Stock: p.Stock, IsActive: p.IsActive, ImageURL: p.ImageURL}
	if err := r.db.WithContext(ctx).Create(&m).Error; err != nil {
		return foreignKeyErr(uniqueErr(err, "sku"), "category does not exist")
	}
	p.ID = m.ID
	return nil
}

func (r *ProductRepo) Update(ctx context.Context, p *domain.Product) error {
	m := productModel{SKU: p.SKU, Name: p.Name, Description: p.Description, CategoryID: p.CategoryID,
		Price: p.Price, CostPrice: p.CostPrice, Stock: p.Stock, IsActive: p.IsActive, ImageURL: p.ImageURL}
	// Select lists the columns explicitly so zero values (stock 0, inactive) are written too.
	res := r.db.WithContext(ctx).Model(&productModel{ID: p.ID}).Select(productWritable).Updates(&m)
	if res.Error != nil {
		return foreignKeyErr(uniqueErr(res.Error, "sku"), "category does not exist")
	}
	return mustAffect(res)
}

// Delete soft-deletes products that appear in orders (history must stay intact) and
// hard-deletes the rest.
func (r *ProductRepo) Delete(ctx context.Context, id int64) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var used int64
		if err := tx.Model(&orderItemModel{}).Where("product_id = ?", id).Count(&used).Error; err != nil {
			return err
		}
		if used > 0 {
			return mustAffect(tx.Model(&productModel{ID: id}).Update("is_active", false))
		}
		return mustAffect(tx.Delete(&productModel{}, id))
	})
}

func (r *ProductRepo) AdjustStock(ctx context.Context, id int64, delta int) (*domain.Product, error) {
	res := r.db.WithContext(ctx).Model(&productModel{}).
		Where("id = ? AND stock + ? >= 0", id, delta).
		Update("stock", gorm.Expr("stock + ?", delta))
	if res.Error != nil {
		return nil, res.Error
	}
	if res.RowsAffected == 0 {
		if _, err := r.GetByID(ctx, id); err != nil {
			return nil, err
		}
		return nil, domain.ErrInsufficientStock
	}
	return r.GetByID(ctx, id)
}

func (r *ProductRepo) SetImage(ctx context.Context, id int64, url string) error {
	return mustAffect(r.db.WithContext(ctx).Model(&productModel{ID: id}).Update("image_url", url))
}
