import type { Metadata } from "next";
import { ProductsView } from "@/components/admin/products-view";

export const metadata: Metadata = { title: "สินค้า" };

export default function AdminProductsPage() {
  return <ProductsView />;
}
