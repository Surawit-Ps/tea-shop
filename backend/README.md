# shopbot: Go backend for an online shop with a RAG + NL2SQL chatbot

The backend serves two sides:
- **Storefront (buyer side)**: customers browse products, place orders, track and cancel orders, and chat with the shop's bot.
- **Back office (management side)**: managers handle products, stock, orders, customers, the knowledge base and the dashboard, and use their own chatbot to ask about sales and internal data.

Stack: Go · Fiber v2 · GORM + SQLite (`github.com/glebarez/sqlite`, pure Go, no CGO) · any OpenAI-compatible LLM (OpenAI, Ollama, vLLM, OpenRouter, Typhoon, ...)

## Hexagonal structure

```
cmd/server/                    composition root (wires adapters → core), seeds the knowledge base
internal/core/
  domain/                      entities + business rules (Product, Order status transitions, Actor/Role, Audience)
  ports/inbound.go             use cases called by primary adapters (CatalogService, OrderService, ChatService, ...)
  ports/outbound.go            interfaces the core needs (repositories, SQLSandbox, LLM, Embedder)
  services/                    use-case implementations: auth, catalog, order, knowledge (RAG), nl2sql, chat
internal/adapters/
  primary/http/                Fiber REST API (storefront + /admin)
  secondary/sqlite/            GORM: models.go (persistence models + AutoMigrate), repositories, vector store, SQL sandbox, seed data
  secondary/llm/               OpenAI-compatible client, offline hash embedder, Disabled LLM
internal/config/               reads env vars
  secondary/storage/           ImageStorage port → local disk (/uploads); swap for S3/GCS without touching the core
assets/products/               demo product illustrations (SVG, embedded with go:embed, served at /static/products)
scripts/gen_product_images.py  regenerates assets/products/*.svg
```

The core imports no Fiber, SQLite or HTTP-client code. To change the database or LLM, write a new adapter that implements a port and wire it in `main.go`.

**GORM notes**
- GORM models (`*Model` in `models.go`) are kept separate from the domain structs and converted with `toDomain()`, so the domain carries no gorm tags.
- Tables are created with `AutoMigrate` at startup. To move to Postgres, change the driver in `db.go`. The repos are almost all query builder, except the SQL sandbox and a few SQLite-only bits such as `datetime()` in the NL2SQL prompt.
- Updates use `Select(columns...).Updates(...)` so zero values (`stock: 0`, `is_active: false`) are written too. `is_active` intentionally has no default because GORM would skip `false`.
- The SQL sandbox runs LLM-generated SQL on the `*sql.DB` under GORM's read-only handle, not `db.Raw`, because GORM substitutes every `?` in the text, including ones inside string literals.
- Timestamps are stored as UTC text `YYYY-MM-DD HH:MM:SS+00:00` (`_time_format=sqlite`), which SQLite's `date()`/`datetime()` understand.

## How the chatbot works

```
question ─► Router (LLM, JSON) ─┬─ rag  ─► KnowledgeService.Search (embeddings + cosine, filtered by audience)
                                ├─ sql  ─► NL2SQL: LLM → SQL → SQLSandbox (self-corrects once if the query fails)
                                ├─ both ─► RAG first, then NL2SQL with the products RAG matched as hints
                                └─ none ─► small talk
                     ─► Answer LLM (role persona + context + history) ─► answer + sources + rows
```

**RAG → NL2SQL hand-off (route `both`)**: RAG runs first. Product documents it matches (`source = product:<id>`) are passed to NL2SQL as hints such as "id 5 (ชาดอกคาโมมายล์ 50g), ...". The model is told to use `products.id IN (...)` when the question asks about a property that isn't in product names (e.g. "ชาไม่มีคาเฟอีน เหลือกี่ชิ้น"), to keep only the ids that really fit, and to ignore the list when the question names a product. RAG answers *which* products fit; SQL gives their live price and stock.

One `ChatService` serves both sides. The **Actor** decides what the bot may see:

| | Guest | Logged-in customer | Admin |
|---|---|---|---|
| RAG | `public` documents | `public` documents | `public` + `internal` (SOP, suppliers, promotion plans) |
| SQL | products, categories | + only **their own** orders and order_items | every table (customers without password_hash) |
| `cost_price` | ✗ | ✗ | ✓ |

**NL2SQL security** (`secondary/sqlite/sql_sandbox.go`), several layers:
1. Static checks: exactly one `SELECT`/`WITH` statement, no comments, no write/DDL keywords, no `PRAGMA`/`ATTACH`, no `sqlite_*`/`main.` or internal tables (`auth_tokens`, `documents`, `chat_*`), and only the tables the role is allowed.
2. **Role-scoped virtual schema**: the generated query is wrapped in CTEs with the same names as the real tables, which shadow them. A customer's `orders` is `SELECT ... FROM main.orders WHERE customer_id = ?`, so even a query without a WHERE clause can never see other people's data.
3. Runs on a **read-only connection** (`mode=ro` + `PRAGMA query_only`) with a 5-second timeout and a 200-row cap.

**RAG**: documents are chunked (~600 characters, 120 overlap, cut at paragraph/sentence boundaries; Thai is supported), embedded and stored as BLOBs in `document_chunks`, then searched by cosine similarity in Go, which is enough for a shop-sized corpus. Products are indexed into the knowledge base automatically on create/edit/delete. If you change the embedding model, the server reindexes at startup, or call `POST /admin/knowledge/reindex`.

**Offline mode**: without an LLM configured, the server uses a local embedder (character n-gram hashing). RAG and the chatbot still work and answer with the matching passages; NL2SQL returns 503.

## Running it

```bash
go run ./cmd/server                      # offline mode, seeds demo data (a tea shop) automatically

# OpenAI
LLM_API_KEY=sk-... go run ./cmd/server

# Ollama (local)
LLM_BASE_URL=http://localhost:11434/v1 LLM_MODEL=qwen2.5:7b EMBEDDING_MODEL=bge-m3 go run ./cmd/server

go test ./...
```

| Env | Default | |
|---|---|---|
| `PORT` | `8080` | |
| `DB_PATH` | `shop.db` | |
| `ADMIN_API_KEY` | `admin-secret` | **change this before deploying** |
| `SHOP_NAME` | ร้านชาใบเตย | used in the chatbot persona |
| `SEED` | `true` | seeds demo data when the database is empty |
| `UPLOAD_DIR` | `uploads` | where uploaded product images are stored (served at `/uploads`) |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | any OpenAI-compatible endpoint |
| `LLM_API_KEY` | – | the LLM is on when this or `LLM_BASE_URL` is set |
| `LLM_MODEL` | `gpt-4o-mini` | |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | |
| `EMBEDDING_PROVIDER` | `openai` when the LLM is on, else `local` | |

## Demo data (mock)

When the database is empty, the server seeds a tea shop, "ร้านชาใบเตย":
- **31 products in 5 categories**: ชาใบ (13, including 1 retired item `TEA-099` with `is_active=false`), ชาพร้อมดื่ม (5), อุปกรณ์ชงชา (6), ขนมทานคู่ชา (5), ชุดของขวัญ (3). Some are low on stock or sold out, for testing the dashboard and chatbot.
- **Every product has an image** at `/static/products/<sku>.svg`. These are illustrations bundled into the binary. Products without an image get `/static/products/placeholder.svg` on the storefront.
- **8 customers, 120 orders** spread over the past 60 days with every status, plus 6 knowledge-base documents (4 public, 2 internal).

Demo customers: `somchai@`, `suda@`, `john@`, `wipa@`, `thana@`, `kamonwan@`, `emily@`, `piya@example.com`. Password: `password123`.

To regenerate or edit the illustrations: `python3 scripts/gen_product_images.py` (then rebuild, because the files are embedded). To use real photos, upload them through the API below.

## API

Authentication: customers send `Authorization: Bearer <token>` (from register/login). Admins send `X-Admin-Key: <ADMIN_API_KEY>`.

**Storefront** `/api/v1`
| Method | Path | |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | returns a token |
| GET | `/me` | customer |
| GET | `/categories`, `/products?q=&category_id=&limit=&offset=`, `/products/:id` | public |
| POST | `/orders` `{items:[{product_id,quantity}], shipping_address}` | customer; stock is decremented atomically |
| GET | `/orders`, `/orders/:id` | customer (own orders only) |
| POST | `/orders/:id/cancel` | only while the order is pending; stock is returned |
| POST | `/chat` `{message, session_id?}` | guest or customer |

**Back office** `/api/v1/admin` (X-Admin-Key)
| Method | Path | |
|---|---|---|
| GET | `/dashboard` | revenue, orders by status, best sellers, low stock |
| GET/POST | `/categories` | |
| GET/POST | `/products`; GET/PUT/DELETE `/products/:id` | a product with order history is soft-deleted |
| PATCH | `/products/:id/stock` `{delta}` | |
| POST | `/products/:id/image` (multipart field `image`) | jpeg/png/webp/gif up to 5 MB; the type is checked from the file bytes; the old image is deleted |
| GET | `/orders?status=&customer_id=`, `/orders/:id` | |
| PATCH | `/orders/:id/status` `{status}` | pending→paid→shipped→completed; cancel allowed from pending/paid |
| GET | `/customers` | |
| GET/POST | `/knowledge/documents` `{title, content, audience: public\|internal}` | |
| DELETE | `/knowledge/documents/:id` | |
| POST | `/knowledge/reindex`, `/knowledge/search` `{query, top_k}` | |
| POST | `/nl2sql` `{question}` | shows the SQL + rows (for debugging) |
| POST | `/chat` `{message, session_id?}` | back-office chatbot |

Example:
```bash
curl -XPOST localhost:8080/api/v1/admin/chat -H 'X-Admin-Key: admin-secret' -H 'Content-Type: application/json' \
  -d '{"message":"ยอดขาย 30 วันล่าสุดเท่าไร สินค้าไหนใกล้หมดและต้องสั่งจากใคร"}'
```
Chat responses include `route`, `sources` (RAG passages) and `sql` (the SQL is shown only on the admin side; customers see only the rows).

## Scaling further
- Many documents: switch `DocumentRepo.Search` to sqlite-vec, pgvector or Qdrant by writing a new adapter. The core does not change.
- Real payments, a cart, JWT/refresh tokens, and rate-limiting `/chat` per IP.
