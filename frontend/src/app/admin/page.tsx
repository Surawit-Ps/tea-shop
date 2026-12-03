import type { Metadata } from "next";
import { DashboardView } from "@/components/admin/dashboard-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "ภาพรวม" };

export default function AdminDashboardPage() {
  return <DashboardView />;
}
