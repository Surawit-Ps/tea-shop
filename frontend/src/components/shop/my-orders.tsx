"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, ChevronDown, CircleDollarSign, Clock, Package, Truck, XCircle } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/store";
import type { Order, OrderStatus } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, formatBaht, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorNote, Skeleton, StatusBadge, staggerChild, staggerParent } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

const STEPS: { status: OrderStatus; label: string; icon: typeof Clock }[] = [
  { status: "pending", label: "สั่งซื้อแล้ว", icon: Clock },
  { status: "paid", label: "ชำระเงิน", icon: CircleDollarSign },
  { status: "shipped", label: "จัดส่ง", icon: Truck },
  { status: "completed", label: "สำเร็จ", icon: CheckCircle2 },
];

export function MyOrders() {
  const session = useSession();
  const { data, error, loading, reload, setData } = useApi(() => (session ? api.myOrders() : Promise.resolve({ data: [] })), [session?.token]);

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20">
        <EmptyState icon={<Package className="h-7 w-7" />} title="เข้าสู่ระบบเพื่อดูคำสั่งซื้อ">
          <Link href="/login?next=/orders" className="mt-2 inline-block rounded-full bg-leaf-700 px-5 py-2.5 font-medium text-cream-50">เข้าสู่ระบบ</Link>
        </EmptyState>
      </div>
    );
  }

  const orders = data?.data ?? [];
  const replace = (o: Order) => setData((d) => d && { ...d, data: d.data.map((x) => (x.id === o.id ? o : x)) });

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="font-display text-4xl font-semibold text-leaf-900">คำสั่งซื้อของฉัน</h1>
        <p className="mt-2 text-ink/55">ติดตามสถานะการจัดส่ง หรือยกเลิกคำสั่งซื้อที่ยังไม่ชำระเงิน</p>
      </motion.div>
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data ? (
        <div className="space-y-4">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : orders.length === 0 ? (
        <EmptyState icon={<Package className="h-7 w-7" />} title="ยังไม่มีคำสั่งซื้อ">
          <Link href="/products" className="text-leaf-700 underline">เริ่มช้อปเลย</Link>
        </EmptyState>
      ) : (
        <motion.ul initial="hidden" animate="show" variants={staggerParent} className="space-y-4">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} onChange={replace} />
          ))}
        </motion.ul>
      )}
    </div>
  );
}

function OrderCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const stepIndex = STEPS.findIndex((s) => s.status === order.status);

  async function cancel() {
    if (!confirm(`ยกเลิกคำสั่งซื้อ #${order.id}?`)) return;
    setBusy(true);
    try {
      onChange(await api.cancelOrder(order.id));
      toast("ยกเลิกคำสั่งซื้อแล้ว", "info");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.li variants={staggerChild} layout className="overflow-hidden rounded-[28px] bg-white/80 shadow-soft ring-1 ring-leaf-900/5">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-4 p-5 text-left">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-700">
          <Package className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-leaf-900">#{order.id}</span>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-0.5 truncate text-sm text-ink/55">
            {formatDate(order.created_at, true)} · {order.items.length} รายการ
          </p>
        </div>
        <span className="font-display text-xl font-semibold text-leaf-900">{formatBaht(order.total)}</span>
        <ChevronDown className={cn("h-5 w-5 text-ink/40 transition", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}>
            <div className="space-y-6 border-t border-leaf-900/5 p-5">
              {order.status === "cancelled" ? (
                <p className="flex items-center gap-2 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">
                  <XCircle className="h-5 w-5" /> คำสั่งซื้อนี้ถูกยกเลิกแล้ว
                </p>
              ) : (
                <ol className="flex items-center">
                  {STEPS.map((s, i) => {
                    const done = i <= stepIndex;
                    return (
                      <li key={s.status} className="flex flex-1 items-center last:flex-none">
                        <div className="flex flex-col items-center gap-1.5">
                          <motion.div
                            initial={{ scale: 0.6 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: i * 0.1 }}
                            className={cn("flex h-10 w-10 items-center justify-center rounded-full", done ? "bg-leaf-600 text-white shadow-soft" : "bg-cream-200 text-ink/35")}
                          >
                            <s.icon className="h-5 w-5" />
                          </motion.div>
                          <span className={cn("text-xs", done ? "font-medium text-leaf-800" : "text-ink/40")}>{s.label}</span>
                        </div>
                        {i < STEPS.length - 1 && (
                          <div className="mx-2 mb-5 h-1 flex-1 overflow-hidden rounded-full bg-cream-200">
                            <motion.div className="h-full bg-leaf-500" initial={{ width: 0 }} animate={{ width: i < stepIndex ? "100%" : "0%" }} transition={{ delay: 0.15 + i * 0.12, duration: 0.4 }} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
              <ul className="space-y-2 text-sm">
                {order.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-4">
                    <Link href={`/products/${it.product_id}`} className="hover:text-leaf-700">
                      {it.product_name} <span className="text-ink/45">× {it.quantity}</span>
                    </Link>
                    <span>{formatBaht(it.unit_price * it.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-end justify-between gap-4 text-sm">
                <p className="max-w-md text-ink/55">
                  <b className="text-ink/75">จัดส่งที่:</b> {order.shipping_address}
                </p>
                {order.status === "pending" && (
                  <Button variant="outline" size="sm" onClick={cancel} loading={busy} className="border-rose-200 text-rose-600 hover:bg-rose-50">
                    ยกเลิกคำสั่งซื้อ
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
