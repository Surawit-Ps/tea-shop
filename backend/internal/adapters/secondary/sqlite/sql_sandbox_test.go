package sqlite

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"shopbot/internal/core/domain"
)

func newTestDB(t *testing.T) *DB {
	t.Helper()
	db, err := Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if _, err := SeedDemoData(context.Background(), db); err != nil {
		t.Fatal(err)
	}
	return db
}

func newTestSandbox(t *testing.T, db *DB) *SQLSandbox {
	t.Helper()
	sb, err := NewSQLSandbox(db)
	if err != nil {
		t.Fatal(err)
	}
	return sb
}

func TestSandboxRejectsUnsafeSQL(t *testing.T) {
	sb := newTestSandbox(t, newTestDB(t))
	admin := domain.Actor{Role: domain.RoleAdmin}
	customer := domain.Actor{Role: domain.RoleCustomer, CustomerID: 1}
	guest := domain.Actor{Role: domain.RoleGuest}
	cases := []struct {
		name  string
		actor domain.Actor
		sql   string
	}{
		{"delete", admin, "DELETE FROM products"},
		{"cte delete", admin, "WITH x AS (SELECT 1) DELETE FROM products"},
		{"stacked", admin, "SELECT 1; DROP TABLE products"},
		{"comment", admin, "SELECT * FROM products -- hi"},
		{"pragma", admin, "SELECT * FROM pragma_table_info('customers')"},
		{"sqlite_master", admin, "SELECT sql FROM sqlite_master"},
		{"schema prefix", customer, "SELECT * FROM main.orders"},
		{"tokens table", admin, "SELECT * FROM auth_tokens"},
		{"quoted tokens", admin, `SELECT * FROM "auth_tokens"`},
		{"password", admin, "SELECT password_hash FROM customers"},
		{"attach", admin, "ATTACH DATABASE 'x.db' AS x"},
		{"customer reads customers", customer, "SELECT * FROM customers"},
		{"customer reads cost", customer, "SELECT cost_price FROM products"},
		{"guest reads orders", guest, "SELECT * FROM orders"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := sb.Execute(context.Background(), tc.actor, tc.sql)
			if !errors.Is(err, domain.ErrUnsafeSQL) {
				t.Fatalf("want ErrUnsafeSQL, got %v", err)
			}
		})
	}
}

func TestSandboxScopesCustomerOrders(t *testing.T) {
	db := newTestDB(t)
	sb := newTestSandbox(t, db)
	ctx := context.Background()

	var want int64
	if err := db.RW.Model(&orderModel{}).Where("customer_id = ?", 2).Count(&want).Error; err != nil {
		t.Fatal(err)
	}
	res, err := sb.Execute(ctx, domain.Actor{Role: domain.RoleCustomer, CustomerID: 2}, "SELECT COUNT(*) AS n FROM orders")
	if err != nil {
		t.Fatal(err)
	}
	if got := res.Rows[0]["n"].(int64); got != want {
		t.Fatalf("customer sees %d orders, want %d", got, want)
	}
	// A '?' inside a string literal must not shift the scoping arguments.
	res, err = sb.Execute(ctx, domain.Actor{Role: domain.RoleCustomer, CustomerID: 2},
		"SELECT COUNT(*) AS n FROM orders WHERE shipping_address <> 'what?'")
	if err != nil {
		t.Fatal(err)
	}
	if got := res.Rows[0]["n"].(int64); got != want {
		t.Fatalf("with '?' literal: customer sees %d orders, want %d", got, want)
	}
	// Joins through order_items must stay scoped as well.
	res, err = sb.Execute(ctx, domain.Actor{Role: domain.RoleCustomer, CustomerID: 2},
		"SELECT COUNT(DISTINCT order_id) AS n FROM order_items")
	if err != nil {
		t.Fatal(err)
	}
	if got := res.Rows[0]["n"].(int64); got > want {
		t.Fatalf("customer sees items of %d orders, owns %d", got, want)
	}

	res, err = sb.Execute(ctx, domain.Actor{Role: domain.RoleAdmin},
		"WITH s AS (SELECT status, COUNT(*) c FROM orders GROUP BY status) SELECT * FROM s ORDER BY c DESC")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Rows) == 0 {
		t.Fatal("admin query returned no rows")
	}
}
