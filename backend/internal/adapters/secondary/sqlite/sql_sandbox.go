package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"
	"unicode"

	"shopbot/internal/core/domain"
)

const (
	sandboxMaxRows = 200
	sandboxTimeout = 5 * time.Second
)

// SQLSandbox runs LLM-generated SQL safely. Defence in depth:
//  1. Static checks: one SELECT/WITH statement, no comments, no write/DDL keywords,
//     no internal tables, no schema prefixes, only the tables the role may see.
//  2. Role-scoped "virtual schema": the query is wrapped in CTEs that shadow the real
//     tables (CTE names take precedence over table names in SQLite). A customer's
//     "orders" CTE only contains their own orders; hidden columns are not projected.
//  3. Execution on a read-only connection (mode=ro + PRAGMA query_only) with a timeout
//     and a row cap.
//
// This is the one place that bypasses the GORM query builder: the query text comes from the
// LLM. It runs on the *sql.DB under GORM's read-only handle rather than db.Raw, because GORM
// substitutes every '?' in the text, including ones inside string literals, which could shift
// the customer-id arguments of the scoping CTEs.
type SQLSandbox struct{ ro *sql.DB }

func NewSQLSandbox(db *DB) (*SQLSandbox, error) {
	ro, err := db.RO.DB()
	if err != nil {
		return nil, err
	}
	return &SQLSandbox{ro: ro}, nil
}

type shadowTable struct {
	name   string
	def    string // SELECT over main.<table>; may contain ? bound to the customer id
	params int
	schema string
}

var (
	tblCategories = shadowTable{name: "categories",
		def:    "SELECT id, name, description FROM main.categories",
		schema: "categories(id INTEGER PK, name TEXT, description TEXT)"}

	tblProductsPublic = shadowTable{name: "products",
		def:    "SELECT id, sku, name, description, category_id, price, stock, image_url, created_at FROM main.products WHERE is_active = 1",
		schema: "products(id INTEGER PK, sku TEXT, name TEXT, description TEXT, category_id INTEGER -> categories.id, price REAL /* THB */, stock INTEGER /* units available */, image_url TEXT, created_at TEXT)"}

	tblProductsAdmin = shadowTable{name: "products",
		def:    "SELECT id, sku, name, description, category_id, price, cost_price, stock, is_active, image_url, created_at, updated_at FROM main.products",
		schema: "products(id INTEGER PK, sku TEXT, name TEXT, description TEXT, category_id INTEGER -> categories.id, price REAL /* selling price THB */, cost_price REAL /* purchase cost THB, profit = price - cost_price */, stock INTEGER, is_active INTEGER /* 1 = on sale */, image_url TEXT, created_at TEXT, updated_at TEXT)"}

	tblCustomersAdmin = shadowTable{name: "customers",
		def:    "SELECT id, name, email, phone, created_at FROM main.customers",
		schema: "customers(id INTEGER PK, name TEXT, email TEXT, phone TEXT, created_at TEXT /* registration time */)"}

	tblOrdersAdmin = shadowTable{name: "orders",
		def:    "SELECT id, customer_id, status, total, shipping_address, created_at, updated_at FROM main.orders",
		schema: "orders(id INTEGER PK, customer_id INTEGER -> customers.id, status TEXT /* pending|paid|shipped|completed|cancelled */, total REAL /* THB */, shipping_address TEXT, created_at TEXT /* order time */, updated_at TEXT)"}

	tblOrdersCustomer = shadowTable{name: "orders",
		def: "SELECT id, status, total, shipping_address, created_at, updated_at FROM main.orders WHERE customer_id = ?", params: 1,
		schema: "orders(id INTEGER PK, status TEXT /* pending|paid|shipped|completed|cancelled */, total REAL /* THB */, shipping_address TEXT, created_at TEXT /* order time */, updated_at TEXT) -- only the current customer's orders"}

	tblItemsAdmin = shadowTable{name: "order_items",
		def:    "SELECT id, order_id, product_id, product_name, quantity, unit_price FROM main.order_items",
		schema: "order_items(id INTEGER PK, order_id INTEGER -> orders.id, product_id INTEGER -> products.id, product_name TEXT, quantity INTEGER, unit_price REAL /* THB at time of order */)"}

	tblItemsCustomer = shadowTable{name: "order_items",
		def: "SELECT oi.id, oi.order_id, oi.product_id, oi.product_name, oi.quantity, oi.unit_price FROM main.order_items oi JOIN main.orders o ON o.id = oi.order_id WHERE o.customer_id = ?", params: 1,
		schema: tblItemsAdmin.schema + " -- only items of the current customer's orders"}
)

// allTables are the real tables the static check knows about.
var allTables = []string{"categories", "products", "customers", "orders", "order_items",
	"auth_tokens", "documents", "document_chunks", "chat_sessions", "chat_messages"}

func tablesFor(a domain.Actor) []shadowTable {
	switch a.Role {
	case domain.RoleAdmin:
		return []shadowTable{tblCategories, tblProductsAdmin, tblCustomersAdmin, tblOrdersAdmin, tblItemsAdmin}
	case domain.RoleCustomer:
		return []shadowTable{tblCategories, tblProductsPublic, tblOrdersCustomer, tblItemsCustomer}
	default:
		return []shadowTable{tblCategories, tblProductsPublic}
	}
}

func (s *SQLSandbox) Schema(a domain.Actor) string {
	var b strings.Builder
	for _, t := range tablesFor(a) {
		b.WriteString(t.schema)
		b.WriteString("\n")
	}
	return b.String()
}

var forbiddenWords = map[string]bool{
	"insert": true, "update": true, "delete": true, "drop": true, "alter": true, "create": true,
	"attach": true, "detach": true, "pragma": true, "vacuum": true, "reindex": true, "analyze": true,
	"begin": true, "commit": true, "rollback": true, "savepoint": true, "release": true, "trigger": true,
	"main": true, "temp": true, "temporary": true, "load_extension": true, "readfile": true, "writefile": true,
	"password_hash": true, "fts3_tokenizer": true,
}

// Validate performs the static checks for the actor.
func (s *SQLSandbox) Validate(a domain.Actor, query string) (string, error) {
	q := strings.TrimSpace(query)
	q = strings.TrimSpace(strings.TrimSuffix(q, ";"))
	if q == "" {
		return "", fmt.Errorf("%w: empty query", domain.ErrUnsafeSQL)
	}
	tokens, err := tokenize(q)
	if err != nil {
		return "", err
	}
	if len(tokens) == 0 || (tokens[0] != "select" && tokens[0] != "with") {
		return "", fmt.Errorf("%w: only SELECT queries are allowed", domain.ErrUnsafeSQL)
	}
	allowed := map[string]bool{}
	for _, t := range tablesFor(a) {
		allowed[t.name] = true
	}
	for _, tok := range tokens {
		switch {
		case tok == ";":
			return "", fmt.Errorf("%w: multiple statements are not allowed", domain.ErrUnsafeSQL)
		case tok == "?":
			return "", fmt.Errorf("%w: parameters are not allowed", domain.ErrUnsafeSQL)
		case forbiddenWords[tok], strings.HasPrefix(tok, "sqlite_"), strings.HasPrefix(tok, "pragma_"):
			return "", fmt.Errorf("%w: %q is not allowed", domain.ErrUnsafeSQL, tok)
		case tok == "cost_price" && !a.IsAdmin():
			return "", fmt.Errorf("%w: %q is not available", domain.ErrUnsafeSQL, tok)
		}
		for _, t := range allTables {
			if tok == t && !allowed[t] {
				return "", fmt.Errorf("%w: table %q is not available", domain.ErrUnsafeSQL, t)
			}
		}
	}
	return q, nil
}

func (s *SQLSandbox) Execute(ctx context.Context, a domain.Actor, query string) (*domain.QueryResult, error) {
	q, err := s.Validate(a, query)
	if err != nil {
		return nil, err
	}
	var ctes []string
	var args []any
	for _, t := range tablesFor(a) {
		ctes = append(ctes, t.name+" AS ("+t.def+")")
		for i := 0; i < t.params; i++ {
			args = append(args, a.CustomerID)
		}
	}
	wrapped := "WITH " + strings.Join(ctes, ",\n") + "\nSELECT * FROM (\n" + q + "\n) LIMIT " + fmt.Sprint(sandboxMaxRows+1)

	ctx, cancel := context.WithTimeout(ctx, sandboxTimeout)
	defer cancel()
	rows, err := s.ro.QueryContext(ctx, wrapped, args...)
	if err != nil {
		return nil, fmt.Errorf("query error: %w", err)
	}
	defer rows.Close()
	cols, err := rows.Columns()
	if err != nil {
		return nil, err
	}
	res := &domain.QueryResult{Columns: cols, Rows: []map[string]any{}}
	for rows.Next() {
		if len(res.Rows) == sandboxMaxRows {
			res.Truncated = true
			break
		}
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, err
		}
		row := make(map[string]any, len(cols))
		for i, c := range cols {
			if b, ok := vals[i].([]byte); ok {
				vals[i] = string(b)
			}
			row[c] = vals[i]
		}
		res.Rows = append(res.Rows, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("query error: %w", err)
	}
	return res, nil
}

// tokenize lower-cases identifiers/keywords, drops string literals and rejects comments.
// Quoted identifiers ("x", `x`, [x]) become plain identifier tokens so they cannot dodge checks.
func tokenize(q string) ([]string, error) {
	var toks []string
	r := []rune(q)
	for i := 0; i < len(r); i++ {
		c := r[i]
		switch {
		case unicode.IsSpace(c):
		case c == '-' && i+1 < len(r) && r[i+1] == '-', c == '/' && i+1 < len(r) && r[i+1] == '*':
			return nil, fmt.Errorf("%w: comments are not allowed", domain.ErrUnsafeSQL)
		case c == '\'':
			for i++; i < len(r); i++ {
				if r[i] == '\'' {
					if i+1 < len(r) && r[i+1] == '\'' {
						i++
						continue
					}
					break
				}
			}
			if i >= len(r) {
				return nil, fmt.Errorf("%w: unterminated string", domain.ErrUnsafeSQL)
			}
		case c == '"' || c == '`' || c == '[':
			end := c
			if c == '[' {
				end = ']'
			}
			j := i + 1
			for j < len(r) && r[j] != end {
				j++
			}
			if j >= len(r) {
				return nil, fmt.Errorf("%w: unterminated identifier", domain.ErrUnsafeSQL)
			}
			toks = append(toks, strings.ToLower(string(r[i+1:j])))
			i = j
		case unicode.IsLetter(c) || c == '_':
			j := i
			for j < len(r) && (unicode.IsLetter(r[j]) || unicode.IsDigit(r[j]) || r[j] == '_' || r[j] == '$') {
				j++
			}
			toks = append(toks, strings.ToLower(string(r[i:j])))
			i = j - 1
		case c == ';' || c == '?':
			toks = append(toks, string(c))
		}
	}
	return toks, nil
}
