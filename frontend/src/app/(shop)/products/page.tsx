import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductsBrowser } from "@/components/shop/products-browser";

export const metadata: Metadata = { title: "สินค้าทั้งหมด" };

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-[60vh] max-w-7xl px-5 pt-6 lg:px-8"><div className="skeleton h-14 w-72 rounded-2xl" /></div>}>
      <ProductsBrowser />
    </Suspense>
  );
}
