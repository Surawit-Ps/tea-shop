import type { Metadata } from "next";
import { ProductsView } from "@/components/admin/products-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "สินค้า" };

export default function AdminProductsPage() {
  return <ProductsView />;
}
