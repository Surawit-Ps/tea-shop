package services

import (
	"context"
	"strings"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

const lowStockThreshold = 10

type orderService struct {
	orders    ports.OrderRepository
	customers ports.CustomerRepository
}

func NewOrderService(o ports.OrderRepository, c ports.CustomerRepository) ports.OrderService {
	return &orderService{orders: o, customers: c}
}

func (s *orderService) PlaceOrder(ctx context.Context, actor domain.Actor, lines []domain.OrderLine, address string) (*domain.Order, error) {
	if actor.Role != domain.RoleCustomer {
		return nil, domain.ErrUnauthorized
	}
	if len(lines) == 0 {
		return nil, domain.Invalid("order must contain at least one item")
	}
	if strings.TrimSpace(address) == "" {
		return nil, domain.Invalid("shipping_address is required")
	}
	merged := map[int64]int{}
	var order []int64
	for _, l := range lines {
		if l.Quantity <= 0 || l.ProductID <= 0 {
			return nil, domain.Invalid("each item needs product_id and a positive quantity")
		}
		if _, ok := merged[l.ProductID]; !ok {
			order = append(order, l.ProductID)
		}
		merged[l.ProductID] += l.Quantity
	}
	clean := make([]domain.OrderLine, 0, len(order))
	for _, id := range order {
		clean = append(clean, domain.OrderLine{ProductID: id, Quantity: merged[id]})
	}
	return s.orders.Create(ctx, actor.CustomerID, clean, strings.TrimSpace(address))
}

func (s *orderService) ListMyOrders(ctx context.Context, actor domain.Actor, limit, offset int) ([]domain.Order, error) {
	if actor.Role != domain.RoleCustomer {
		return nil, domain.ErrUnauthorized
	}
	limit, offset = page(limit, offset)
	return s.orders.List(ctx, domain.OrderFilter{CustomerID: actor.CustomerID, Limit: limit, Offset: offset})
}

func (s *orderService) GetOrder(ctx context.Context, actor domain.Actor, id int64) (*domain.Order, error) {
	o, err := s.orders.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !actor.IsAdmin() && o.CustomerID != actor.CustomerID {
		return nil, domain.ErrNotFound // do not leak other customers' orders
	}
	return o, nil
}

func (s *orderService) CancelMyOrder(ctx context.Context, actor domain.Actor, id int64) (*domain.Order, error) {
	o, err := s.GetOrder(ctx, actor, id)
	if err != nil {
		return nil, err
	}
	if o.Status != domain.OrderPending {
		return nil, domain.Invalid("only pending orders can be cancelled by the customer")
	}
	return s.UpdateStatus(ctx, id, domain.OrderCancelled)
}

func (s *orderService) ListOrders(ctx context.Context, f domain.OrderFilter) ([]domain.Order, error) {
	f.Limit, f.Offset = page(f.Limit, f.Offset)
	return s.orders.List(ctx, f)
}

func (s *orderService) UpdateStatus(ctx context.Context, id int64, status domain.OrderStatus) (*domain.Order, error) {
	o, err := s.orders.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if !o.Status.CanTransitionTo(status) {
		return nil, domain.Invalid("cannot change status from %s to %s", o.Status, status)
	}
	if err := s.orders.UpdateStatus(ctx, id, status); err != nil {
		return nil, err
	}
	return s.orders.GetByID(ctx, id)
}

func (s *orderService) ListCustomers(ctx context.Context, limit, offset int) ([]domain.Customer, error) {
	limit, offset = page(limit, offset)
	return s.customers.List(ctx, limit, offset)
}

func (s *orderService) Dashboard(ctx context.Context) (*domain.Dashboard, error) {
	return s.orders.Dashboard(ctx, lowStockThreshold)
}
