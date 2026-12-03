"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Lock, MapPin, ShoppingBag } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { api } from "@/lib/api";
import { cart, cartTotal, useCart, useSession } from "@/lib/store";
import type { Order } from "@/lib/types";
import { formatBaht } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { EmptyState, ErrorNote } from "@/components/ui/misc";
import { FreeShippingBar } from "./cart-drawer";
import { QtyStepper } from "./qty-stepper";

export function Checkout() {
  const lines = useCart();
  const session = useSession();
  const total = cartTotal(lines);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  // Show a fresh checkout (not the old success screen) when the user comes back later.
  useLayoutEffect(() => () => setPlaced(null), []);

  async function placeOrder() {
    setBusy(true);
    setError(null);
    try {
      const order = await api.placeOrder(
        lines.map((l) => ({ product_id: l.product.id, quantity: l.qty })),
        address,
      );
      cart.clear();
      setPlaced(order);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (placed) return <Success order={placed} />;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20">
        <EmptyState icon={<ShoppingBag className="h-7 w-7" />} title="ตะกร้ายังว่างอยู่">
          <Link href="/products" className="font-medium text-leaf-700 underline underline-offset-4">เลือกซื้อสินค้า</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8">
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8 font-display text-4xl font-semibold text-leaf-900">
        ชำระเงิน
      </motion.h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="space-y-6">
          <div className="rounded-[32px] bg-white/80 p-6 shadow-soft ring-1 ring-leaf-900/5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-leaf-900">
              <MapPin className="h-5 w-5 text-leaf-600" /> ที่อยู่จัดส่ง
            </h2>
            {session ? (
              <>
                <p className="mb-3 text-sm text-ink/60">
                  ผู้รับ: <b className="text-ink">{session.customer.name}</b> · {session.customer.phone || session.customer.email}
                </p>
                <Textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์" />
              </>
            ) : (
              <div className="rounded-2xl bg-cream-100 p-5 text-sm">
                กรุณาเข้าสู่ระบบก่อนสั่งซื้อ เพื่อให้ติดตามคำสั่งซื้อได้
                <div className="mt-4 flex gap-2">
                  <Link href="/login?next=/checkout" className="rounded-full bg-leaf-700 px-5 py-2.5 font-medium text-cream-50">เข้าสู่ระบบ</Link>
                  <Link href="/register?next=/checkout" className="rounded-full px-5 py-2.5 font-medium text-leaf-800 ring-1 ring-leaf-700/20">สมัครสมาชิก</Link>
                </div>
              </div>
            )}
          </div>
          <div className="rounded-[32px] bg-white/80 p-6 shadow-soft ring-1 ring-leaf-900/5">
            <h2 className="mb-4 font-semibold text-leaf-900">รายการสินค้า ({lines.length})</h2>
            <ul className="divide-y divide-leaf-900/5">
              <AnimatePresence initial={false}>
                {lines.map((l) => (
                  <motion.li key={l.product.id} layout exit={{ opacity: 0, height: 0 }} className="flex items-center gap-4 py-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.product.image_url} alt="" className="h-16 w-16 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{l.product.name}</p>
                      <p className="text-sm text-ink/50">{formatBaht(l.product.price)}</p>
                    </div>
                    <QtyStepper size="sm" value={l.qty} max={l.product.stock} onChange={(n) => cart.setQty(l.product.id, n)} />
                    <p className="w-24 text-right font-semibold">{formatBaht(l.product.price * l.qty)}</p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        </motion.section>

        <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="h-fit space-y-4 rounded-[32px] bg-white/80 p-6 shadow-soft ring-1 ring-leaf-900/5 lg:sticky lg:top-28">
          <h2 className="font-semibold text-leaf-900">สรุปคำสั่งซื้อ</h2>
          <FreeShippingBar total={total} />
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink/60">ยอดรวมสินค้า</dt><dd>{formatBaht(total)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink/60">ค่าจัดส่ง</dt><dd className="text-leaf-700">{total >= 800 ? "ฟรี" : "50 บาท (แจ้งตอนชำระเงิน)"}</dd></div>
          </dl>
          <div className="flex items-baseline justify-between border-t border-leaf-900/5 pt-4">
            <span className="font-medium">ยอดชำระ</span>
            <span className="font-display text-3xl font-semibold text-leaf-900">{formatBaht(total)}</span>
          </div>
          {error && <ErrorNote message={error} />}
          <Button size="lg" className="w-full" onClick={placeOrder} loading={busy} disabled={!session || !address.trim()}>
            <Lock className="h-4 w-4" /> ยืนยันคำสั่งซื้อ
          </Button>
          <p className="text-center text-xs text-ink/45">ชำระผ่าน PromptPay / โอน / บัตร ได้หลังยืนยันคำสั่งซื้อ</p>
        </motion.aside>
      </div>
    </div>
  );
}

function Success({ order }: { order: Order }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-20 text-center">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="relative flex h-28 w-28 items-center justify-center rounded-full bg-leaf-600 shadow-lift">
        <svg viewBox="0 0 52 52" className="h-14 w-14">
          <motion.path d="M14 27l8 8 16-18" fill="none" stroke="#fdfbf6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.5 }} />
        </svg>
        {Array.from({ length: 12 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute h-2.5 w-2.5 rounded-full"
            style={{ background: ["#95bf76", "#c98a2e", "#568a3a", "#e4d5b4"][i % 4] }}
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: Math.cos((i / 12) * Math.PI * 2) * 110, y: Math.sin((i / 12) * Math.PI * 2) * 110, opacity: 0, scale: 0.4 }}
            transition={{ delay: 0.3, duration: 1.1, ease: "easeOut" }}
          />
        ))}
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
        <h1 className="mt-8 font-display text-4xl font-semibold text-leaf-900">สั่งซื้อสำเร็จ!</h1>
        <p className="mt-3 text-ink/60">
          หมายเลขคำสั่งซื้อ <b className="text-leaf-800">#{order.id}</b> · ยอดชำระ <b className="text-leaf-800">{formatBaht(order.total)}</b>
        </p>
        <p className="mt-1 text-sm text-ink/45">กรุณาชำระเงินภายใน 24 ชั่วโมง</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/orders" className="rounded-full bg-leaf-700 px-6 py-3 font-medium text-cream-50 shadow-soft">ดูคำสั่งซื้อ</Link>
          <Link href="/products" className="rounded-full px-6 py-3 font-medium text-leaf-800 ring-1 ring-leaf-700/20">ช้อปต่อ</Link>
        </div>
      </motion.div>
    </div>
  );
}
