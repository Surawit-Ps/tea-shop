// Types mirror the Go backend JSON (backend/internal/core/domain).

export type Category = { id: number; name: string; description: string };

/** Storefront product (cost and active flag are hidden by the API). */
export type Product = {
  id: number;
  sku: string;
  name: string;
  description: string;
  category_id: number;
  category_name: string;
  price: number;
  stock: number;
  in_stock: boolean;
  image_url: string;
};

/** Back-office product. */
export type AdminProduct = Omit<Product, "in_stock"> & {
  cost_price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Customer = { id: number; name: string; email: string; phone: string; created_at: string };

export type OrderStatus = "pending" | "paid" | "shipped" | "completed" | "cancelled";

export type OrderItem = {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
};

export type Order = {
  id: number;
  customer_id: number;
  customer_name?: string;
  status: OrderStatus;
  total: number;
  shipping_address: string;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
};

export type TopProduct = { product_id: number; name: string; quantity: number; revenue: number };

export type Dashboard = {
  total_revenue: number;
  orders_by_status: Partial<Record<OrderStatus, number>>;
  total_customers: number;
  top_products: TopProduct[] | null;
  low_stock: AdminProduct[] | null;
  revenue_last_30d: number;
  orders_last_30d: number;
  low_stock_threshold: number;
};

export type Audience = "public" | "internal";

export type KnowledgeDocument = {
  id: number;
  title: string;
  content: string;
  audience: Audience;
  source: string;
  chunks: number;
  created_at: string;
};

export type ScoredChunk = { document_id: number; title: string; audience: Audience; source: string; content: string; score: number };

export type QueryResult = { columns: string[]; rows: Record<string, unknown>[]; truncated: boolean };

export type SQLAnswer = { question: string; sql?: string; result?: QueryResult; error?: string };

export type ChatRoute = "rag" | "sql" | "both" | "none";

export type ChatResponse = {
  session_id: string;
  answer: string;
  route: ChatRoute;
  sql?: SQLAnswer;
  sources?: ScoredChunk[];
};

export type List<T> = { data: T[]; total?: number };
