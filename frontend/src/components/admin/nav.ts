import { BookOpenText, Bot, LayoutDashboard, Package, ReceiptText, Users } from "lucide-react";

export const ADMIN_NAV = [
  { href: "/admin", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/admin/products", label: "สินค้า", icon: Package },
  { href: "/admin/orders", label: "คำสั่งซื้อ", icon: ReceiptText },
  { href: "/admin/customers", label: "ลูกค้า", icon: Users },
  { href: "/admin/knowledge", label: "ฐานความรู้", icon: BookOpenText },
  { href: "/admin/assistant", label: "ผู้ช่วย AI", icon: Bot },
] as const;

export const isActive = (pathname: string, href: string) =>
  href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
