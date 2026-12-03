# frontend: storefront + back office for ใบเตย Tea House

Next.js 16.5 (App Router, Turbopack, Cache Components) · Tailwind CSS 4 · `motion` (animations) · `lucide-react`

This frontend works with the Go backend in [`../backend`](../backend). Next rewrites `/api`, `/static` and `/uploads` to the backend, so there is no CORS to deal with. To run everything with Docker, see [`../README.md`](../README.md).

## Running it

```bash
# 1) backend (http://localhost:8080)
cd ../backend && go run ./cmd/server

# 2) frontend (http://localhost:3000)
npm install
npm run dev                 # or: BACKEND_URL=http://host:port npm run dev
```

| Env | Default |
|---|---|
| `BACKEND_URL` | `http://localhost:8080`, read when `next dev` / `next build` runs (`next.config` is serialized into the production build, so rebuild after changing it) |

Test accounts: customers use `suda@example.com` / `password123` (the login page has a "ใช้บัญชีทดลอง" button). The back office uses admin key `admin-secret`.

## Pages

**Storefront**
- `/`: hero with parallax and floating products, categories, recommended products, a "from leaf to cup" story section, AI promo
- `/products`: instant search, filter by category (animated pill), sort, in-stock only
- `/products/[id]`: image zoom on hover, quantity stepper, add-to-cart animation, products from the same category
- Cart drawer (spring slide-in) with a free-shipping progress bar, `/checkout` with a confetti success animation
- `/login`, `/register`, `/orders` (status timeline, cancel pending orders)
- Chat widget in the bottom-right corner on every page (RAG + NL2SQL). When logged in, you can ask about your own orders.

**Back office** `/admin` (enter the admin key)
- Dashboard: KPI count-up, order-status donut, best sellers, low stock (+10 restock button), latest orders
- Products: CRUD, drag-and-drop image upload, stock adjustment, margin, add categories
- Orders: status tabs, detail view, status changes that follow the allowed flow
- Customers, knowledge base (add/delete/reindex/semantic search tester)
- AI assistant: shows SQL and result tables, plus an NL2SQL playground

## Structure

```
src/app/(shop)/…           storefront pages (navbar/footer/cart/chat in layout.tsx)
src/app/admin/…            back-office pages (shell + key login in components/admin/admin-shell.tsx)
src/components/ui/         Button, Input, Modal, Toast, Skeleton, Reveal ... (shared design system)
src/components/shop/       storefront components
src/components/admin/      back-office components
src/components/chat/       ChatThread + Markdown (shared by the widget and the back-office assistant)
src/lib/api.ts             API client (sends the Bearer token / X-Admin-Key automatically)
src/lib/store.ts           session, cart and admin-key stores (useSyncExternalStore + localStorage)
src/lib/use-api.ts         client-side data-loading hook
```

## Notes on Next 16
- `cacheComponents` is on, so pages you leave stay mounted (React Activity). Transient menus and dialogs close themselves with a `useLayoutEffect` cleanup, and data reloads when you come back to a page.
- Components that read the URL (`usePathname`, `useParams`, `useSearchParams`) must sit inside `<Suspense>`, or Next 16.5 reports a blocking-prerender error.
- Product images are SVG/uploads served by the backend, so they use plain `<img>` instead of `next/image`.
