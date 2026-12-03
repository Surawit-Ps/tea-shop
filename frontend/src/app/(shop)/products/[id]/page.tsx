import { Suspense } from "react";
import { ProductDetail } from "@/components/shop/product-detail";

export default function ProductPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-5 py-10 lg:px-8"><div className="skeleton aspect-square max-w-xl rounded-[36px]" /></div>}>
      <ProductDetail />
    </Suspense>
  );
}
