import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersView } from "@/components/admin/orders-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;
import { Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "คำสั่งซื้อ" };

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
      <OrdersView />
    </Suspense>
  );
}
