"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, ReceiptText, RefreshCw, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn, formatBaht, formatDate, formatNumber, STATUS_LABEL } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton, StatusBadge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { OrderDetailModal } from "./order-detail";
import { AdminError, PageHeader, SearchBox } from "./ui";

type Tab = OrderStatus | "";
const TABS: Tab[] = ["", "pending", "paid", "shipped", "completed", "cancelled"];
const PAGE = 50;

export function OrdersView() {
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const openParam = Number(params.get("open")) || null;

  const [status, setStatus] = useState<Tab>("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [more, setMore] = useState<Order[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  const orders = useApi(() => api.admin.orders({ status, limit: PAGE }), [status]);
  const dash = useApi(() => api.admin.dashboard(), []);

  // the detail dialog is transient: close it when the page is hidden
  useLayoutEffect(() => () => setSelected(null), []);

  // /admin/orders?open=12 (links from the dashboard) opens that order
  useEffect(() => {
    if (!openParam) return;
    let cancelled = false;
    api.admin
      .order(openParam)
      .then((o) => !cancelled && setSelected(o))
      .catch((e: Error) => !cancelled && toast(e.message, "error"))
      .finally(() => !cancelled && router.replace("/admin/orders", { scroll: false }));
    return () => {
      cancelled = true;
    };
  }, [openParam, router, toast]);

  const counts = dash.data?.orders_by_status ?? {};
  const totalAll = Object.values(counts).reduce((n, v) => n + (v ?? 0), 0);
  const loaded = [...(orders.data?.data ?? []), ...more];
  const total = orders.data?.total ?? (status ? (counts[status] ?? 0) : totalAll);
  const term = q.trim().toLowerCase();
  const list = term
    ? loaded.filter((o) => String(o.id).includes(term.replace("#", "")) || (o.customer_name ?? "").toLowerCase().includes(term))
    : loaded;

  function changeTab(t: Tab) {
    setStatus(t);
    setMore([]);
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const res = await api.admin.orders({ status, limit: PAGE, offset: loaded.length });
      setMore((m) => [...m, ...res.data]);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setLoadingMore(false);
    }
  }

  function updated(o: Order) {
    setSelected(o);
    const patch = (arr: Order[]) => arr.map((x) => (x.id === o.id ? o : x));
    orders.setData((d) => (d ? { ...d, data: patch(d.data) } : d));
    setMore(patch);
    dash.reload();
  }

  return (
    <div>
      <PageHeader
        eyebrow="การขาย"
        title="คำสั่งซื้อ"
        description="ติดตามและอัปเดตสถานะคำสั่งซื้อ ตั้งแต่รอชำระเงินจนถึงจัดส่งสำเร็จ"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setMore([]);
              orders.reload();
              dash.reload();
            }}
          >
            <RefreshCw className={cn("h-4 w-4", orders.loading && "animate-spin")} /> รีเฟรช
          </Button>
        }
      />

      {/* status tabs with sliding underline */}
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div role="tablist" aria-label="สถานะคำสั่งซื้อ" className="-mx-1 flex gap-1 overflow-x-auto border-b border-leaf-900/10 px-1 scrollbar-thin">
          {TABS.map((t) => {
            const active = status === t;
            const n = t ? counts[t] : totalAll;
            return (
              <button
                key={t || "all"}
                role="tab"
                aria-selected={active}
                onClick={() => changeTab(t)}
                className={cn("relative shrink-0 whitespace-nowrap px-3.5 pb-3 pt-1.5 text-sm font-medium transition-colors", active ? "text-leaf-900" : "text-ink/50 hover:text-ink/80")}
              >
                {t ? STATUS_LABEL[t] : "ทั้งหมด"}
                {dash.data && (
                  <span className={cn("ml-1.5 rounded-full px-1.5 py-0.5 text-[11px]", active ? "bg-leaf-100 text-leaf-800" : "bg-cream-200 text-ink/50")}>
                    {formatNumber(n ?? 0)}
                  </span>
                )}
                {active && <motion.span layoutId="orders-tab-underline" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-leaf-600" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              </button>
            );
          })}
        </div>
        <SearchBox value={q} onChange={setQ} label="ค้นหาคำสั่งซื้อ" placeholder="ค้นหาเลขที่หรือชื่อลูกค้า…" icon={<Search className="h-4 w-4" />} className="lg:w-72" />
      </div>

      {orders.error && !orders.data ? (
        <AdminError message={orders.error} onRetry={orders.reload} />
      ) : !orders.data ? (
        <div className="space-y-2">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={<ReceiptText className="h-7 w-7" />} title={term ? "ไม่พบคำสั่งซื้อที่ค้นหา" : "ยังไม่มีคำสั่งซื้อในสถานะนี้"}>
          {term ? "ลองค้นหาด้วยเลขที่คำสั่งซื้อหรือชื่อลูกค้าอื่น" : "เมื่อมีลูกค้าสั่งซื้อ รายการจะแสดงที่นี่"}
        </EmptyState>
      ) : (
        <div className={cn("overflow-hidden rounded-3xl bg-white/85 shadow-soft ring-1 ring-leaf-900/5 transition-opacity", orders.loading && "opacity-60")}>
          <div className="hidden grid-cols-[90px_1.6fr_1.2fr_80px_120px_130px_24px] gap-4 border-b border-leaf-900/5 bg-cream-100/60 px-6 py-3 text-xs font-semibold text-leaf-800 md:grid">
            <span>เลขที่</span>
            <span>ลูกค้า</span>
            <span>วันที่</span>
            <span className="text-right">สินค้า</span>
            <span className="text-right">ยอดรวม</span>
            <span>สถานะ</span>
            <span />
          </div>
          <ul>
            <AnimatePresence initial={false}>
              {list.map((o, i) => (
                <motion.li
                  key={o.id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i * 0.02, 0.3) } }}
                  exit={{ opacity: 0 }}
                  className="border-b border-leaf-900/5 last:border-0"
                >
                  <button
                    onClick={() => setSelected(o)}
                    className="group grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left transition hover:bg-leaf-50/50 md:grid-cols-[90px_1.6fr_1.2fr_80px_120px_130px_24px] md:px-6"
                  >
                    <span className="font-semibold text-leaf-900">#{o.id}</span>
                    <span className="order-3 truncate text-sm text-ink/80 md:order-none">{o.customer_name ?? `ลูกค้า #${o.customer_id}`}</span>
                    <span className="order-5 text-xs text-ink/50 md:order-none md:text-sm">{formatDate(o.created_at, true)}</span>
                    <span className="hidden text-right text-sm tabular-nums text-ink/60 md:block">{o.items?.length ?? 0} รายการ</span>
                    <span className="order-4 text-right font-semibold tabular-nums text-leaf-900 md:order-none">{formatBaht(o.total)}</span>
                    <span className="order-2 justify-self-end md:order-none md:justify-self-start">
                      <StatusBadge status={o.status} />
                    </span>
                    <ChevronRight className="hidden h-4 w-4 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-leaf-600 md:block" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}

      {orders.data && !term && loaded.length < total && (
        <div className="mt-6 flex flex-col items-center gap-2">
          <p className="text-xs text-ink/45">
            แสดง {formatNumber(loaded.length)} จาก {formatNumber(total)} รายการ
          </p>
          <Button variant="secondary" size="sm" loading={loadingMore} onClick={loadMore}>
            โหลดเพิ่ม
          </Button>
        </div>
      )}

      <OrderDetailModal order={selected} onClose={() => setSelected(null)} onUpdated={updated} />
    </div>
  );
}
