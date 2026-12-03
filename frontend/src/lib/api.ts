import { adminKeyStore, sessionStore } from "./store";
import type {
  AdminProduct,
  Category,
  ChatResponse,
  Customer,
  Dashboard,
  KnowledgeDocument,
  List,
  Order,
  OrderStatus,
  Product,
  ScoredChunk,
  SQLAnswer,
} from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal };

/** Calls the Go backend through the Next rewrite (/api → BACKEND_URL). */
export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (path.startsWith("/admin")) {
    const key = adminKeyStore.get();
    if (key) headers["X-Admin-Key"] = key;
  } else {
    const session = sessionStore.get();
    if (session) headers.Authorization = `Bearer ${session.token}`;
  }
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`/api/v1${path}`, { method: opts.method ?? "GET", headers, body, signal: opts.signal });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/admin") && sessionStore.get()) sessionStore.set(null);
    throw new ApiError(friendlyError(data?.error, res.status), res.status);
  }
  return data as T;
}

function friendlyError(msg: string | undefined, status: number): string {
  if (!msg) return status >= 500 ? "เซิร์ฟเวอร์ขัดข้อง ลองใหม่อีกครั้ง" : `เกิดข้อผิดพลาด (${status})`;
  if (msg.startsWith("insufficient stock")) return `สินค้าไม่พอ: ${msg.split(": ")[1] ?? ""}`.trim();
  if (msg === "unauthorized") return "กรุณาเข้าสู่ระบบ หรือข้อมูลเข้าสู่ระบบไม่ถูกต้อง";
  if (msg.includes("email already exists")) return "อีเมลนี้ถูกใช้แล้ว";
  if (msg === "llm is not configured") return "ยังไม่ได้ตั้งค่า LLM บนเซิร์ฟเวอร์";
  return msg.replace(/^invalid input: /, "");
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== "" && s.set(k, String(v)));
  const str = s.toString();
  return str ? `?${str}` : "";
};

type AuthResult = { customer: Customer; token: string };

export const api = {
  // ---- storefront ----
  categories: () => request<List<Category>>("/categories"),
  products: (p: { q?: string; category_id?: number; limit?: number; offset?: number } = {}) =>
    request<List<Product>>(`/products${qs(p)}`),
  product: (id: number) => request<Product>(`/products/${id}`),
  login: (email: string, password: string) =>
    request<AuthResult>("/auth/login", { method: "POST", body: { email, password } }),
  register: (b: { name: string; email: string; phone: string; password: string }) =>
    request<AuthResult>("/auth/register", { method: "POST", body: b }),
  placeOrder: (items: { product_id: number; quantity: number }[], shipping_address: string) =>
    request<Order>("/orders", { method: "POST", body: { items, shipping_address } }),
  myOrders: () => request<List<Order>>("/orders?limit=100"),
  myOrder: (id: number) => request<Order>(`/orders/${id}`),
  cancelOrder: (id: number) => request<Order>(`/orders/${id}/cancel`, { method: "POST" }),
  chat: (message: string, session_id?: string) =>
    request<ChatResponse>("/chat", { method: "POST", body: { message, session_id } }),

  // ---- back office ----
  admin: {
    dashboard: () => request<Dashboard>("/admin/dashboard"),
    products: (p: { q?: string; category_id?: number; limit?: number; offset?: number } = {}) =>
      request<List<AdminProduct>>(`/admin/products${qs({ limit: 100, ...p })}`),
    createProduct: (b: Partial<AdminProduct>) => request<AdminProduct>("/admin/products", { method: "POST", body: b }),
    updateProduct: (id: number, b: Partial<AdminProduct>) =>
      request<AdminProduct>(`/admin/products/${id}`, { method: "PUT", body: b }),
    deleteProduct: (id: number) => request<void>(`/admin/products/${id}`, { method: "DELETE" }),
    adjustStock: (id: number, delta: number) =>
      request<AdminProduct>(`/admin/products/${id}/stock`, { method: "PATCH", body: { delta } }),
    uploadImage: (id: number, file: File) => {
      const form = new FormData();
      form.append("image", file);
      return request<AdminProduct>(`/admin/products/${id}/image`, { method: "POST", form });
    },
    categories: () => request<List<Category>>("/admin/categories"),
    createCategory: (b: { name: string; description: string }) =>
      request<Category>("/admin/categories", { method: "POST", body: b }),
    orders: (p: { status?: OrderStatus | ""; customer_id?: number; limit?: number; offset?: number } = {}) =>
      request<List<Order>>(`/admin/orders${qs({ limit: 100, ...p })}`),
    order: (id: number) => request<Order>(`/admin/orders/${id}`),
    setOrderStatus: (id: number, status: OrderStatus) =>
      request<Order>(`/admin/orders/${id}/status`, { method: "PATCH", body: { status } }),
    customers: () => request<List<Customer>>("/admin/customers?limit=100"),
    documents: () => request<List<KnowledgeDocument>>("/admin/knowledge/documents"),
    addDocument: (b: { title: string; content: string; audience: "public" | "internal" }) =>
      request<KnowledgeDocument>("/admin/knowledge/documents", { method: "POST", body: b }),
    deleteDocument: (id: number) => request<void>(`/admin/knowledge/documents/${id}`, { method: "DELETE" }),
    reindex: () => request<{ reindexed_documents: number }>("/admin/knowledge/reindex", { method: "POST" }),
    search: (query: string, top_k = 5) =>
      request<List<ScoredChunk>>("/admin/knowledge/search", { method: "POST", body: { query, top_k } }),
    nl2sql: (question: string) => request<SQLAnswer>("/admin/nl2sql", { method: "POST", body: { question } }),
    chat: (message: string, session_id?: string) =>
      request<ChatResponse>("/admin/chat", { method: "POST", body: { message, session_id } }),
  },
};
