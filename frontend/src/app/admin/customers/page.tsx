import type { Metadata } from "next";
import { CustomersView } from "@/components/admin/customers-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "ลูกค้า" };

export default function AdminCustomersPage() {
  return <CustomersView />;
}
