package domain

import (
	"errors"
	"fmt"
)

// Sentinel errors mapped to HTTP statuses by the primary adapter.
var (
	ErrNotFound          = errors.New("not found")
	ErrInvalidInput      = errors.New("invalid input")
	ErrConflict          = errors.New("conflict")
	ErrUnauthorized      = errors.New("unauthorized")
	ErrForbidden         = errors.New("forbidden")
	ErrInsufficientStock = errors.New("insufficient stock")
	ErrUnsafeSQL         = errors.New("unsafe sql")
	ErrLLMUnavailable    = errors.New("llm is not configured")
)

// Invalid wraps ErrInvalidInput with a message.
func Invalid(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalidInput, fmt.Sprintf(format, args...))
}
