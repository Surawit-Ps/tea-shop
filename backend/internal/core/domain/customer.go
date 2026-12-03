package domain

import "time"

// Customer is a registered buyer.
type Customer struct {
	ID           int64     `json:"id"`
	Name         string    `json:"name"`
	Email        string    `json:"email"`
	Phone        string    `json:"phone"`
	PasswordHash string    `json:"-"`
	CreatedAt    time.Time `json:"created_at"`
}

// Role identifies which side of the shop a caller belongs to.
type Role string

const (
	RoleGuest    Role = "guest"
	RoleCustomer Role = "customer"
	RoleAdmin    Role = "admin"
)

// Actor is the authenticated caller of a use case.
type Actor struct {
	Role       Role
	CustomerID int64
}

// IsAdmin reports whether the actor is on the management side.
func (a Actor) IsAdmin() bool { return a.Role == RoleAdmin }
