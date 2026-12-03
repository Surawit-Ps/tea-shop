package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net/mail"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

const tokenTTL = 7 * 24 * time.Hour

type authService struct {
	customers ports.CustomerRepository
	tokens    ports.TokenRepository
}

func NewAuthService(c ports.CustomerRepository, t ports.TokenRepository) ports.AuthService {
	return &authService{customers: c, tokens: t}
}

func (s *authService) Register(ctx context.Context, name, email, phone, password string) (*domain.Customer, string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	if strings.TrimSpace(name) == "" {
		return nil, "", domain.Invalid("name is required")
	}
	if _, err := mail.ParseAddress(email); err != nil {
		return nil, "", domain.Invalid("invalid email")
	}
	if len(password) < 8 {
		return nil, "", domain.Invalid("password must be at least 8 characters")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, "", err
	}
	c := &domain.Customer{Name: strings.TrimSpace(name), Email: email, Phone: phone, PasswordHash: string(hash)}
	if err := s.customers.Create(ctx, c); err != nil {
		return nil, "", err
	}
	tok, err := s.issue(ctx, c.ID)
	return c, tok, err
}

func (s *authService) Login(ctx context.Context, email, password string) (*domain.Customer, string, error) {
	c, err := s.customers.GetByEmail(ctx, strings.ToLower(strings.TrimSpace(email)))
	if errors.Is(err, domain.ErrNotFound) {
		return nil, "", domain.ErrUnauthorized
	}
	if err != nil {
		return nil, "", err
	}
	if bcrypt.CompareHashAndPassword([]byte(c.PasswordHash), []byte(password)) != nil {
		return nil, "", domain.ErrUnauthorized
	}
	tok, err := s.issue(ctx, c.ID)
	return c, tok, err
}

func (s *authService) Authenticate(ctx context.Context, token string) (domain.Actor, error) {
	id, err := s.tokens.CustomerID(ctx, token)
	if err != nil {
		return domain.Actor{Role: domain.RoleGuest}, domain.ErrUnauthorized
	}
	return domain.Actor{Role: domain.RoleCustomer, CustomerID: id}, nil
}

func (s *authService) Me(ctx context.Context, actor domain.Actor) (*domain.Customer, error) {
	if actor.Role != domain.RoleCustomer {
		return nil, domain.ErrUnauthorized
	}
	return s.customers.GetByID(ctx, actor.CustomerID)
}

func (s *authService) issue(ctx context.Context, customerID int64) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	tok := hex.EncodeToString(b)
	return tok, s.tokens.Save(ctx, tok, customerID, time.Now().Add(tokenTTL))
}
