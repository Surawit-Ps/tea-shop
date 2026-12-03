package sqlite

import (
	"context"
	"time"

	"gorm.io/gorm"

	"shopbot/internal/core/domain"
)

type CustomerRepo struct{ db *gorm.DB }

func NewCustomerRepo(db *DB) *CustomerRepo { return &CustomerRepo{db: db.RW} }

func (r *CustomerRepo) Create(ctx context.Context, c *domain.Customer) error {
	m := customerModel{Name: c.Name, Email: c.Email, Phone: c.Phone, PasswordHash: c.PasswordHash}
	if err := r.db.WithContext(ctx).Create(&m).Error; err != nil {
		return uniqueErr(err, "email")
	}
	c.ID, c.CreatedAt = m.ID, m.CreatedAt
	return nil
}

func (r *CustomerRepo) GetByEmail(ctx context.Context, email string) (*domain.Customer, error) {
	var m customerModel
	if err := r.db.WithContext(ctx).Where("email = ?", email).First(&m).Error; err != nil {
		return nil, notFound(err)
	}
	c := m.toDomain()
	return &c, nil
}

func (r *CustomerRepo) GetByID(ctx context.Context, id int64) (*domain.Customer, error) {
	var m customerModel
	if err := r.db.WithContext(ctx).First(&m, id).Error; err != nil {
		return nil, notFound(err)
	}
	c := m.toDomain()
	return &c, nil
}

func (r *CustomerRepo) List(ctx context.Context, limit, offset int) ([]domain.Customer, error) {
	var ms []customerModel
	if err := r.db.WithContext(ctx).Omit("password_hash").Order("id").Limit(limit).Offset(offset).Find(&ms).Error; err != nil {
		return nil, err
	}
	out := make([]domain.Customer, len(ms))
	for i := range ms {
		out[i] = ms[i].toDomain()
	}
	return out, nil
}

type TokenRepo struct{ db *gorm.DB }

func NewTokenRepo(db *DB) *TokenRepo { return &TokenRepo{db: db.RW} }

func (r *TokenRepo) Save(ctx context.Context, token string, customerID int64, expiresAt time.Time) error {
	return r.db.WithContext(ctx).Create(&authTokenModel{Token: token, CustomerID: customerID, ExpiresAt: expiresAt.UTC()}).Error
}

func (r *TokenRepo) CustomerID(ctx context.Context, token string) (int64, error) {
	var m authTokenModel
	err := r.db.WithContext(ctx).Where("token = ? AND expires_at > ?", token, time.Now().UTC()).First(&m).Error
	return m.CustomerID, notFound(err)
}
