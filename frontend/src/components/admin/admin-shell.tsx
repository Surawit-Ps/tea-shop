"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronsLeft, Leaf, LogOut, Menu, Store, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { adminKeyStore, useAdminKey } from "@/lib/store";
import { cn } from "@/lib/format";
import { ADMIN_NAV, isActive } from "./nav";
import { LoginScreen } from "./login-screen";
import { useMounted } from "./ui";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  const key = useAdminKey();
  const [verifying, setVerifying] = useState(false);

  // The key lives in localStorage: render a neutral splash until we are in the browser.
  if (!mounted) return <Splash />;
  if (!key || verifying) return <LoginScreen onVerifying={setVerifying} />;
  return <Frame>{children}</Frame>;
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper" aria-busy="true">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-3xl bg-gradient-to-br from-leaf-500 to-leaf-800 text-cream-50 shadow-soft">
          <Leaf className="h-7 w-7" />
        </div>
        <p className="text-sm text-ink/45">กำลังโหลดหลังร้าน…</p>
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  // Close the drawer when the shell is hidden (Activity) so it is closed on return.
  useLayoutEffect(() => () => setDrawer(false), []);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  return (
    <div className="flex min-h-dvh bg-paper">
      {/* desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 88 : 272 }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
        className="sticky top-0 hidden h-dvh shrink-0 lg:block"
      >
        <SidebarBody collapsed={collapsed} layoutId="admin-nav-desktop" onToggle={() => setCollapsed((c) => !c)} />
      </motion.aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-leaf-900/40 backdrop-blur-sm" onClick={() => setDrawer(false)} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="เมนูหลังร้าน"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 36 }}
              className="absolute inset-y-0 left-0 w-[82%] max-w-xs"
            >
              <SidebarBody layoutId="admin-nav-mobile" onNavigate={() => setDrawer(false)} onClose={() => setDrawer(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* mobile top bar */}
        <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-leaf-900/5 px-4 lg:hidden">
          <button onClick={() => setDrawer(true)} aria-label="เปิดเมนู" className="rounded-xl p-2 text-leaf-800 transition hover:bg-leaf-50">
            <Menu className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-leaf-500 to-leaf-800 text-cream-50">
              <Leaf className="h-4 w-4" />
            </span>
            <span className="font-display font-semibold text-leaf-900">
              <Suspense fallback="Back Office">
                <CurrentTitle />
              </Suspense>
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

function CurrentTitle() {
  const pathname = usePathname();
  return ADMIN_NAV.find((n) => isActive(pathname, n.href))?.label ?? "Back Office";
}

function SidebarBody({
  collapsed = false,
  layoutId,
  onToggle,
  onNavigate,
  onClose,
}: {
  collapsed?: boolean;
  layoutId: string;
  onToggle?: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-leaf-900 text-cream-100">
      {/* soft glow */}
      <div aria-hidden className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-leaf-500/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-tea/20 blur-3xl" />

      <div className={cn("relative flex h-20 items-center gap-3", collapsed ? "justify-center px-0" : "px-6")}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-leaf-300 to-leaf-600 text-leaf-900 shadow-soft">
          <Leaf className="h-5 w-5" />
        </span>
        {!collapsed && (
          <motion.div initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="min-w-0 flex-1 leading-tight">
            <p className="font-display text-lg font-semibold text-cream-50">ใบเตย</p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-leaf-300">Back Office</p>
          </motion.div>
        )}
        {onClose && (
          <button onClick={onClose} aria-label="ปิดเมนู" className="rounded-xl p-2 text-cream-100/70 transition hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="เมนูหลังร้าน" className="relative mt-2 flex-1 space-y-1 overflow-y-auto px-3 scrollbar-thin">
        {!collapsed && <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-leaf-300/60">เมนู</p>}
        <Suspense fallback={<NavLinks pathname="" collapsed={collapsed} layoutId={layoutId} onNavigate={onNavigate} />}>
          <ActiveNavLinks collapsed={collapsed} layoutId={layoutId} onNavigate={onNavigate} />
        </Suspense>
      </nav>

      <div className="relative space-y-1 border-t border-white/10 p-3">
        <Link
          href="/"
          title={collapsed ? "กลับไปหน้าร้าน" : undefined}
          className={cn("flex h-11 items-center gap-3 rounded-2xl text-sm text-cream-100/70 transition hover:bg-white/5 hover:text-cream-50", collapsed ? "justify-center" : "px-3.5")}
        >
          <Store className="h-5 w-5 shrink-0" />
          {!collapsed && "กลับไปหน้าร้าน"}
        </Link>
        <button
          onClick={() => adminKeyStore.set(null)}
          title={collapsed ? "ออกจากระบบ" : undefined}
          className={cn("flex h-11 w-full items-center gap-3 rounded-2xl text-sm text-cream-100/70 transition hover:bg-rose-500/15 hover:text-rose-200", collapsed ? "justify-center" : "px-3.5")}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && "ออกจากระบบ"}
        </button>
        {onToggle && (
          <button
            onClick={onToggle}
            aria-label={collapsed ? "ขยายแถบเมนู" : "ย่อแถบเมนู"}
            className={cn("flex h-10 w-full items-center gap-3 rounded-2xl text-xs text-cream-100/50 transition hover:bg-white/5 hover:text-cream-50", collapsed ? "justify-center" : "px-3.5")}
          >
            <motion.span animate={{ rotate: collapsed ? 180 : 0 }} className="flex">
              <ChevronsLeft className="h-4 w-4" />
            </motion.span>
            {!collapsed && "ย่อเมนู"}
          </button>
        )}
      </div>
    </div>
  );
}

type NavProps = { collapsed: boolean; layoutId: string; onNavigate?: () => void };

/** Reads the pathname inside <Suspense> so the shell itself never blocks on it. */
function ActiveNavLinks(props: NavProps) {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} {...props} />;
}

function NavLinks({ pathname, collapsed, layoutId, onNavigate }: NavProps & { pathname: string }) {
  return (
    <>
      {ADMIN_NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-11 items-center gap-3 rounded-2xl text-[15px] font-medium transition-colors",
              collapsed ? "justify-center" : "px-3.5",
              active ? "text-leaf-900" : "text-cream-100/70 hover:bg-white/5 hover:text-cream-50",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-2xl bg-cream-50 shadow-soft"
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
              />
            )}
            <Icon className={cn("relative h-5 w-5 shrink-0 transition-transform group-hover:scale-110", active && "text-leaf-600")} />
            {!collapsed && <span className="relative truncate">{label}</span>}
          </Link>
        );
      })}
    </>
  );
}
