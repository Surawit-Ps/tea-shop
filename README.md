# ใบเตย Tea House: online shop with a RAG + NL2SQL chatbot

| Folder | What it is |
|---|---|
| [`backend/`](backend) | Go (hexagonal) · Fiber · GORM + SQLite · storefront/back-office API · chatbot (RAG + NL2SQL) · demo data and product images |
| [`frontend/`](frontend) | Next.js 16 · Tailwind 4 · motion · storefront + back office (`/admin`) + chat widget |

## Run with Docker (easiest)

```bash
cp .env.example .env          # optional: set ADMIN_API_KEY, LLM_API_KEY
docker compose up -d --build
```

- Storefront: http://localhost:3000
- Back office: http://localhost:3000/admin (key = `ADMIN_API_KEY`, default `admin-secret`)
- Backend API: http://localhost:8080/api/v1

The database and uploaded images live in the `backend-data` volume. On the first start, demo data is seeded automatically: 31 products, 8 customers and 120 orders. Customer accounts use the password `password123`.

Common commands:
```bash
docker compose logs -f backend      # watch logs
docker compose down                 # stop (data is kept)
docker compose down -v              # stop and wipe the data (seeds again on the next start)
```

Notes:
- With no LLM configured, the chatbot answers from the knowledge base only and NL2SQL returns 503. Set `LLM_API_KEY` (OpenAI) or `LLM_BASE_URL` (Ollama/vLLM, for example `http://host.docker.internal:11434/v1`) in `.env`, then run `docker compose up -d`.
- The frontend reaches the backend at `http://backend:8080` inside the Docker network. This value is baked into the image at build time, so rebuild after changing it.

## Local development (without Docker)

```bash
cd backend && go run ./cmd/server          # :8080 (needs Go 1.27+)
cd frontend && npm install && npm run dev  # :3000 (needs Node 20.9+)
```

Details for each side: [backend/README.md](backend/README.md) · [frontend/README.md](frontend/README.md)
