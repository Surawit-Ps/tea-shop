import type { Metadata } from "next";
import { CustomersView } from "@/components/admin/customers-view";

export const metadata: Metadata = { title: "ลูกค้า" };

export default function AdminCustomersPage() {
  return <CustomersView />;
}
