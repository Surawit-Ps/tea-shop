"use client";

import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, CircleDollarSign, MapPin, PackageCheck, Truck, User } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { cn, formatBaht, formatDate, formatNumber, NEXT_STATUS, STATUS_LABEL } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

const FLOW: OrderStatus[] = ["pending", "paid", "shipped", "completed"];
const FLOW_ICON = { pending: CircleDollarSign, paid: Check, shipped: Truck, completed: PackageCheck } as const;

const ACTION: Record<OrderStatus, { label: string; variant: "primary" | "danger" | "secondary" }> = {
  pending: { label: "รอชำระเงิน", variant: "secondary" },
  paid: { label: "ยืนยันการชำระเงิน", variant: "primary" },
  shipped: { label: "แจ้งจัดส่งแล้ว", variant: "primary" },
  completed: { label: "ปิดคำสั่งซื้อ (สำเร็จ)", variant: "primary" },
  cancelled: { label: "ยกเลิกคำสั่งซื้อ", variant: "danger" },
};

export function OrderDetailModal({ order, onClose, onUpdated }: { order: Order | null; onClose: () => void; onUpdated: (o: Order) => void }) {
  return (
    <Modal open={!!order} onClose={onClose} title={order ? `คำสั่งซื้อ #${order.id}` : ""} className="sm:max-w-2xl">
      {order && <Detail key={order.id} order={order} onUpdated={onUpdated} />}
    </Modal>
  );
}

function Detail({ order, onUpdated }: { order: Order; onUpdated: (o: Order) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<OrderStatus | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = NEXT_STATUS[order.status];
  const step = FLOW.indexOf(order.status);
  const items = order.items ?? [];
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);

  async function move(s: OrderStatus) {
    if (s === "cancelled" && !confirmCancel) return setConfirmCancel(true);
    setBusy(s);
    try {
      const updated = await api.admin.setOrderStatus(order.id, s);
      onUpdated({ ...order, ...updated, items: updated.items?.length ? updated.items : order.items, customer_name: updated.customer_name ?? order.customer_name });
      toast(`เปลี่ยนสถานะเป็น “${STATUS_LABEL[s]}” แล้ว`, "success");
      setConfirmCancel(false);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink/60">
        <StatusBadge status={order.status} />
        <span>สั่งเมื่อ {formatDate(order.created_at, true)}</span>
        {order.updated_at !== order.created_at && <span>อัปเดต {formatDate(order.updated_at, true)}</span>}
      </div>

      {/* progress */}
      {order.status === "cancelled" ? (
        <div className="flex items-center gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
          <Ban className="h-5 w-5" /> คำสั่งซื้อนี้ถูกยกเลิกแล้ว (สต็อกถูกคืนเข้าคลัง)
        </div>
      ) : (
        <ol className="flex items-center">
          {FLOW.map((s, i) => {
            const Icon = FLOW_ICON[s as keyof typeof FLOW_ICON];
            const done = i <= step;
            return (
              <li key={s} className={cn("flex items-center", i < FLOW.length - 1 && "flex-1")}>
                <div className="flex flex-col items-center gap-1.5">
                  <motion.span
                    initial={false}
                    animate={{ scale: i === step ? 1.1 : 1 }}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full ring-4 transition-colors",
                      done ? "bg-leaf-600 text-white ring-leaf-100" : "bg-cream-200 text-ink/35 ring-cream-100",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </motion.span>
                  <span className={cn("whitespace-nowrap text-[11px]", done ? "font-medium text-leaf-800" : "text-ink/40")}>{STATUS_LABEL[s]}</span>
                </div>
                {i < FLOW.length - 1 && (
                  <div className="relative mx-1 mb-5 h-1 flex-1 overflow-hidden rounded-full bg-cream-200">
                    <motion.div className="h-full bg-leaf-500" initial={false} animate={{ width: i < step ? "100%" : "0%" }} transition={{ duration: 0.5 }} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex gap-3 rounded-2xl bg-cream-100/80 p-4">
          <User className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />
          <div className="text-sm">
            <p className="text-xs text-ink/45">ลูกค้า</p>
            <p className="font-medium text-ink/85">{order.customer_name ?? `ลูกค้า #${order.customer_id}`}</p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl bg-cream-100/80 p-4">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />
          <div className="text-sm">
            <p className="text-xs text-ink/45">ที่อยู่จัดส่ง</p>
            <p className="text-ink/80">{order.shipping_address || "–"}</p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl ring-1 ring-leaf-900/10">
        <table className="w-full text-sm">
          <thead className="bg-leaf-50/70 text-left text-xs text-leaf-800">
            <tr>
              <th className="px-4 py-2.5 font-semibold">สินค้า</th>
              <th className="px-2 py-2.5 text-right font-semibold">ราคา</th>
              <th className="px-2 py-2.5 text-right font-semibold">จำนวน</th>
              <th className="px-4 py-2.5 text-right font-semibold">รวม</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="border-t border-leaf-900/5">
                <td className="px-4 py-2.5 text-ink/85">{it.product_name}</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-ink/60">{formatBaht(it.unit_price)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-ink/60">×{formatNumber(it.quantity)}</td>
                <td className="px-4 py-2.5 text-right font-medium tabular-nums text-ink/85">{formatBaht(it.unit_price * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-leaf-900/10 bg-cream-100/60">
              <td className="px-4 py-3 text-ink/60" colSpan={2}>
                รวม {formatNumber(itemCount)} ชิ้น
              </td>
              <td className="px-4 py-3 text-right font-display text-lg font-semibold text-leaf-900" colSpan={2}>
                {formatBaht(order.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="border-t border-leaf-900/5 pt-5">
        {next.length === 0 ? (
          <p className="text-center text-sm text-ink/45">คำสั่งซื้อนี้สิ้นสุดแล้ว ไม่สามารถเปลี่ยนสถานะได้</p>
        ) : (
          <>
            <AnimatePresence>
              {confirmCancel && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-3 overflow-hidden text-right text-sm text-rose-600"
                >
                  กด “ยืนยันการยกเลิก” อีกครั้งเพื่อยกเลิกคำสั่งซื้อ (ระบบจะคืนสต็อกให้)
                </motion.p>
              )}
            </AnimatePresence>
            <div className="flex flex-wrap justify-end gap-2">
              {next.map((s) => (
                <Button key={s} variant={ACTION[s].variant} loading={busy === s} disabled={busy !== null && busy !== s} onClick={() => move(s)}>
                  {s === "cancelled" && confirmCancel ? "ยืนยันการยกเลิก" : ACTION[s].label}
                </Button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
