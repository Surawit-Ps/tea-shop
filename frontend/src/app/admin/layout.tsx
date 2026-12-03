import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: { default: "Back Office", template: "%s | ใบเตย Back Office" },
  robots: { index: false, follow: false },
};

// The back office is client-rendered behind the admin key: AdminShell shows the login screen
// instead of {children} until a key is present, so each admin page exports `instant = false`
// to skip prerender-time instant-navigation validation it can't pass
// (node_modules/next/dist/docs/messages/instant-unrendered-segment.md).
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
