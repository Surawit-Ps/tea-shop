"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { LogOut, Menu, Package, ShoppingBag, User, X } from "lucide-react";
import { Suspense, useLayoutEffect, useState } from "react";
import { cartCount, logout, ui, useCart, useSession } from "@/lib/store";
import { cn } from "@/lib/format";
import { Logo } from "./logo";

const links = [
  { href: "/", label: "หน้าแรก" },
  { href: "/products", label: "สินค้าทั้งหมด" },
  { href: "/orders", label: "คำสั่งซื้อของฉัน" },
];

/** Reads the URL, so it lives in its own Suspense boundary (required on dynamic routes with Cache Components). */
function NavPills() {
  const pathname = usePathname();
  return <PillList isActive={(href) => (href === "/" ? pathname === "/" : pathname.startsWith(href))} />;
}

function PillList({ isActive }: { isActive: (href: string) => boolean }) {
  return (
    <ul className="hidden items-center gap-1 rounded-full bg-white/60 p-1 ring-1 ring-leaf-900/5 md:flex">
      {links.map((l) => (
        <li key={l.href} className="relative">
          {isActive(l.href) && (
            <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-leaf-700" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
          )}
          <Link
            href={l.href}
            className={cn(
              "relative z-10 block rounded-full px-4 py-2 text-sm font-medium transition-colors",
              isActive(l.href) ? "text-cream-50" : "text-ink/70 hover:text-leaf-800",
            )}
          >
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Navbar() {
  const router = useRouter();
  const session = useSession();
  const count = cartCount(useCart());
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));
  // Transient menus close when the route is hidden by Activity.
  useLayoutEffect(() => () => (setMenu(false), setMobile(false)), []);

  return (
    <header className="sticky top-0 z-40">
      <motion.div
        animate={{ paddingTop: scrolled ? 8 : 16, paddingBottom: scrolled ? 8 : 16 }}
        className={cn("transition-colors duration-300", scrolled ? "glass shadow-soft" : "bg-transparent")}
      >
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 lg:px-8">
          <Logo />
          <Suspense fallback={<PillList isActive={() => false} />}>
            <NavPills />
          </Suspense>
          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              {session ? (
                <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-full bg-white/70 py-1.5 pl-1.5 pr-4 text-sm font-medium ring-1 ring-leaf-900/5 transition hover:bg-white">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-leaf-100 text-xs font-bold text-leaf-800">
                    {session.customer.name.slice(0, 1)}
                  </span>
                  {session.customer.name.split(" ")[0]}
                </button>
              ) : (
                <Link href="/login" className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-leaf-800 transition hover:bg-white/70">
                  <User className="h-4 w-4" /> เข้าสู่ระบบ
                </Link>
              )}
              <AnimatePresence>
                {menu && session && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl bg-white p-2 shadow-lift ring-1 ring-leaf-900/5"
                  >
                    <p className="truncate px-3 py-2 text-xs text-ink/50">{session.customer.email}</p>
                    <Link href="/orders" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-leaf-50">
                      <Package className="h-4 w-4" /> คำสั่งซื้อของฉัน
                    </Link>
                    <button
                      onClick={() => {
                        logout();
                        setMenu(false);
                        router.push("/");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" /> ออกจากระบบ
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={ui.openCart}
              className="relative flex h-11 w-11 items-center justify-center rounded-full bg-leaf-700 text-cream-50 shadow-soft transition hover:bg-leaf-800"
              aria-label="ตะกร้าสินค้า"
            >
              <ShoppingBag className="h-5 w-5" />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [1.4, 1], opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-tea px-1 text-[11px] font-bold text-white ring-2 ring-cream-50"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
            <button onClick={() => setMobile(true)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/70 md:hidden" aria-label="เมนู">
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </nav>
      </motion.div>
      <AnimatePresence>
        {mobile && (
          <motion.div className="fixed inset-0 z-50 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-leaf-900/40 backdrop-blur-sm" onClick={() => setMobile(false)} />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="absolute right-0 top-0 h-full w-72 bg-cream-50 p-6 shadow-lift"
            >
              <button onClick={() => setMobile(false)} className="mb-8 ml-auto block rounded-full p-2 hover:bg-leaf-50" aria-label="ปิด">
                <X className="h-5 w-5" />
              </button>
              <ul className="space-y-1">
                {[...links, session ? { href: "#logout", label: "ออกจากระบบ" } : { href: "/login", label: "เข้าสู่ระบบ" }].map((l, i) => (
                  <motion.li key={l.href} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
                    <Link
                      href={l.href === "#logout" ? "/" : l.href}
                      onClick={() => {
                        if (l.href === "#logout") logout();
                        setMobile(false);
                      }}
                      className="block rounded-2xl px-4 py-3 font-display text-lg text-leaf-900 hover:bg-leaf-50"
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
