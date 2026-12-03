"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ArrowRight, Banknote, PackagePlus, PieChart, RefreshCw, ShoppingBag, TrendingUp, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { formatBaht, formatDate, formatNumber, STATUS_LABEL } from "@/lib/format";
import type { AdminProduct, Dashboard, Order, OrderStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton, StatusBadge, staggerChild, staggerParent } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { AdminError, Card, CardTitle, CountUp, PageHeader, ProductThumb } from "./ui";

export const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "#f5b83d",
  paid: "#4fa3e0",
  shipped: "#7b7fe0",
  completed: "#568a3a",
  cancelled: "#e0727f",
};
const STATUS_ORDER: OrderStatus[] = ["pending", "paid", "shipped", "completed", "cancelled"];

export function DashboardView() {
  const dash = useApi(() => api.admin.dashboard(), []);
  const recent = useApi(() => api.admin.orders({ limit: 6 }), []);
  const refresh = () => {
    dash.reload();
    recent.reload();
  };

  return (
    <div>
      <PageHeader
        eyebrow="ภาพรวมร้าน"
        title="สวัสดี ผู้ดูแลร้านใบเตย"
        description="สรุปยอดขาย คำสั่งซื้อ และสต็อกสินค้าล่าสุดของร้านในที่เดียว"
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={dash.loading}>
            <RefreshCw className={dash.loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> รีเฟรช
          </Button>
        }
      />
      {dash.error && !dash.data ? (
        <AdminError message={dash.error} onRetry={dash.reload} />
      ) : !dash.data ? (
        <DashboardSkeleton />
      ) : (
        <Body d={dash.data} onStockChanged={dash.reload} recent={recent} />
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-3xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-3xl" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </div>
  );
}

function Body({
  d,
  onStockChanged,
  recent,
}: {
  d: Dashboard;
  onStockChanged: () => void;
  recent: { data?: { data: Order[] }; error: string | null; loading: boolean; reload: () => void };
}) {
  const totalOrders = STATUS_ORDER.reduce((n, s) => n + (d.orders_by_status[s] ?? 0), 0);
  const kpis = [
    { label: "รายได้รวมทั้งหมด", value: d.total_revenue, format: formatBaht, icon: Banknote, hint: "ไม่รวมคำสั่งซื้อที่ยกเลิก", featured: true },
    { label: "รายได้ 30 วันล่าสุด", value: d.revenue_last_30d, format: formatBaht, icon: TrendingUp, hint: "ยอดขายช่วงเดือนที่ผ่านมา" },
    { label: "คำสั่งซื้อ 30 วัน", value: d.orders_last_30d, format: formatNumber, icon: ShoppingBag, hint: `ทั้งหมด ${formatNumber(totalOrders)} รายการ` },
    { label: "ลูกค้าทั้งหมด", value: d.total_customers, format: formatNumber, icon: Users, hint: "บัญชีที่สมัครกับร้าน" },
  ];

  return (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <motion.div key={k.label} variants={staggerChild} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
            <div
              className={
                k.featured
                  ? "relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-leaf-600 via-leaf-700 to-leaf-900 p-6 text-cream-50 shadow-lift"
                  : "relative h-full overflow-hidden rounded-3xl bg-white/85 p-6 shadow-soft ring-1 ring-leaf-900/5 transition-shadow hover:shadow-lift"
              }
            >
              {k.featured && <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-leaf-300/25 blur-2xl" />}
              <div className="relative flex items-start justify-between gap-3">
                <p className={k.featured ? "text-sm text-leaf-100" : "text-sm text-ink/55"}>{k.label}</p>
                <span className={k.featured ? "flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15" : "flex h-10 w-10 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-600"}>
                  <k.icon className="h-5 w-5" />
                </span>
              </div>
              <p className={k.featured ? "relative mt-3 font-display text-3xl font-semibold" : "relative mt-3 font-display text-3xl font-semibold text-leaf-900"}>
                <CountUp value={k.value} format={k.format} />
              </p>
              <p className={k.featured ? "relative mt-1.5 text-xs text-leaf-200" : "relative mt-1.5 text-xs text-ink/45"}>{k.hint}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <motion.div variants={staggerChild} className="lg:col-span-2">
          <StatusChart byStatus={d.orders_by_status} total={totalOrders} />
        </motion.div>
        <motion.div variants={staggerChild} className="lg:col-span-3">
          <TopProducts d={d} />
        </motion.div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <motion.div variants={staggerChild} className="lg:col-span-2">
          <LowStock items={d.low_stock ?? []} threshold={d.low_stock_threshold} onChanged={onStockChanged} />
        </motion.div>
        <motion.div variants={staggerChild} className="lg:col-span-3">
          <RecentOrders {...recent} />
        </motion.div>
      </div>
    </motion.div>
  );
}

function StatusChart({ byStatus, total }: { byStatus: Dashboard["orders_by_status"]; total: number }) {
  const [hover, setHover] = useState<OrderStatus | null>(null);
  const segments = STATUS_ORDER.reduce<{ s: OrderStatus; n: number; pct: number; offset: number }[]>((acc, s) => {
    const n = byStatus[s] ?? 0;
    const pct = total ? (n / total) * 100 : 0;
    const prev = acc[acc.length - 1];
    acc.push({ s, n, pct, offset: prev ? prev.offset + prev.pct : 0 });
    return acc;
  }, []);
  const focus = hover ? segments.find((x) => x.s === hover) : null;

  return (
    <Card className="h-full">
      <CardTitle icon={<PieChart className="h-4 w-4" />} title="คำสั่งซื้อตามสถานะ" />
      <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col 2xl:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label="กราฟโดนัทคำสั่งซื้อตามสถานะ">
            <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f0e7d3" strokeWidth="5" />
            {segments.map((seg, i) =>
              seg.pct > 0 ? (
                <motion.circle
                  key={seg.s}
                  cx="21"
                  cy="21"
                  r="15.915"
                  fill="none"
                  stroke={STATUS_COLOR[seg.s]}
                  strokeWidth={hover === seg.s ? 6.5 : 5}
                  strokeDashoffset={-seg.offset}
                  initial={{ strokeDasharray: "0 100" }}
                  animate={{ strokeDasharray: `${Math.max(seg.pct - 0.6, 0.1)} ${100 - Math.max(seg.pct - 0.6, 0.1)}` }}
                  transition={{ duration: 0.9, delay: 0.2 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                  onMouseEnter={() => setHover(seg.s)}
                  onMouseLeave={() => setHover(null)}
                  className="cursor-pointer transition-[stroke-width]"
                />
              ) : null,
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <AnimatePresence mode="wait">
              <motion.div key={focus?.s ?? "all"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
                <p className="font-display text-3xl font-semibold text-leaf-900">{formatNumber(focus ? focus.n : total)}</p>
                <p className="text-xs text-ink/50">{focus ? STATUS_LABEL[focus.s] : "คำสั่งซื้อทั้งหมด"}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-2.5">
          {segments.map((seg, i) => (
            <li key={seg.s} onMouseEnter={() => setHover(seg.s)} onMouseLeave={() => setHover(null)} className="rounded-xl px-2 py-1 transition hover:bg-cream-100">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 whitespace-nowrap text-ink/70">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOR[seg.s] }} />
                  {STATUS_LABEL[seg.s]}
                </span>
                <span className="whitespace-nowrap font-medium tabular-nums text-leaf-900">
                  {formatNumber(seg.n)} <span className="text-xs font-normal text-ink/40">({Math.round(seg.pct)}%)</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream-200">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: STATUS_COLOR[seg.s] }}
                  initial={{ width: 0 }}
                  animate={{ width: `${seg.pct}%` }}
                  transition={{ duration: 0.8, delay: 0.3 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function TopProducts({ d }: { d: Dashboard }) {
  const top = (d.top_products ?? []).slice(0, 5);
  const max = Math.max(1, ...top.map((t) => t.quantity));
  return (
    <Card className="h-full">
      <CardTitle
        icon={<Trophy className="h-4 w-4" />}
        title="สินค้าขายดี 5 อันดับ"
        action={
          <Link href="/admin/products" className="flex items-center gap-1 text-sm text-leaf-700 hover:underline">
            ดูสินค้า <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />
      {top.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink/45">ยังไม่มียอดขาย</p>
      ) : (
        <ol className="space-y-4">
          {top.map((t, i) => (
            <li key={t.product_id}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={
                      i === 0
                        ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-tea text-xs font-semibold text-white"
                        : "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cream-200 text-xs font-semibold text-leaf-800"
                    }
                  >
                    {i + 1}
                  </span>
                  <span className="truncate font-medium text-ink/85">{t.name}</span>
                </span>
                <span className="shrink-0 text-xs text-ink/50">
                  <span className="font-semibold text-leaf-900">{formatNumber(t.quantity)}</span> ชิ้น · {formatBaht(t.revenue)}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-cream-100">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-leaf-300 to-leaf-600"
                  initial={{ width: 0 }}
                  animate={{ width: `${(t.quantity / max) * 100}%` }}
                  transition={{ duration: 1, delay: 0.25 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function LowStock({ items, threshold, onChanged }: { items: AdminProduct[]; threshold: number; onChanged: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<Record<number, number>>({});

  async function restock(p: AdminProduct) {
    setBusy(p.id);
    try {
      const updated = await api.admin.adjustStock(p.id, 10);
      setOverrides((o) => ({ ...o, [p.id]: updated.stock }));
      toast(`เพิ่มสต็อก “${p.name}” เป็น ${updated.stock} ชิ้น`, "success");
      if (updated.stock > threshold) onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="h-full">
      <CardTitle
        icon={<AlertTriangle className="h-4 w-4" />}
        title="สินค้าใกล้หมด"
        action={<span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-600 ring-1 ring-rose-100">≤ {threshold} ชิ้น</span>}
      />
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink/45">สต็อกเพียงพอทุกรายการ 🎉</p>
      ) : (
        <ul className="-mx-2 max-h-96 space-y-1 overflow-y-auto px-2 scrollbar-thin">
          <AnimatePresence initial={false}>
            {items.map((p) => {
              const stock = overrides[p.id] ?? p.stock;
              return (
                <motion.li key={p.id} layout exit={{ opacity: 0, x: 20 }} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-cream-100/70">
                  <ProductThumb src={p.image_url} alt={p.name} className="h-12 w-12 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink/85">{p.name}</p>
                    <p className="text-xs text-ink/45">{p.sku}</p>
                  </div>
                  <motion.span
                    key={stock}
                    initial={{ scale: 1.4 }}
                    animate={{ scale: 1 }}
                    className={
                      stock === 0
                        ? "rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-semibold text-white"
                        : stock <= threshold
                          ? "rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600 ring-1 ring-rose-100"
                          : "rounded-full bg-leaf-50 px-2.5 py-0.5 text-xs font-semibold text-leaf-700 ring-1 ring-leaf-100"
                    }
                  >
                    {stock === 0 ? "หมด" : `${stock} ชิ้น`}
                  </motion.span>
                  <Button size="sm" variant="secondary" loading={busy === p.id} onClick={() => restock(p)} aria-label={`เพิ่มสต็อก ${p.name} 10 ชิ้น`}>
                    {busy !== p.id && <PackagePlus className="h-4 w-4" />} +10
                  </Button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </Card>
  );
}

function RecentOrders({ data, error, reload }: { data?: { data: Order[] }; error: string | null; loading: boolean; reload: () => void }) {
  const orders = data?.data ?? [];
  return (
    <Card className="h-full">
      <CardTitle
        icon={<ShoppingBag className="h-4 w-4" />}
        title="คำสั่งซื้อล่าสุด"
        action={
          <Link href="/admin/orders" className="flex items-center gap-1 text-sm text-leaf-700 hover:underline">
            ดูทั้งหมด <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />
      {error && !data ? (
        <AdminError message={error} onRetry={reload} />
      ) : !data ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink/45">ยังไม่มีคำสั่งซื้อ</p>
      ) : (
        <motion.ul variants={staggerParent} initial="hidden" animate="show" className="divide-y divide-leaf-900/5">
          {orders.map((o) => (
            <motion.li key={o.id} variants={staggerChild}>
              <Link href={`/admin/orders?open=${o.id}`} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-cream-100/70">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-xs font-semibold text-leaf-800">#{o.id}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink/85">{o.customer_name ?? `ลูกค้า #${o.customer_id}`}</p>
                  <p className="text-xs text-ink/45">
                    {formatDate(o.created_at, true)} · {o.items?.length ?? 0} รายการ
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums text-leaf-900">{formatBaht(o.total)}</span>
                  <StatusBadge status={o.status} />
                </div>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </Card>
  );
}
