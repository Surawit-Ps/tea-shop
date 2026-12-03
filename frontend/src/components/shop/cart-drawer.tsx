"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { useEffect } from "react";
import { cart, cartTotal, ui, useCart, useUI } from "@/lib/store";
import { formatBaht } from "@/lib/format";
import { QtyStepper } from "./qty-stepper";

export const FREE_SHIPPING = 800;

export function FreeShippingBar({ total }: { total: number }) {
  const pct = Math.min(100, (total / FREE_SHIPPING) * 100);
  const left = FREE_SHIPPING - total;
  return (
    <div className="rounded-2xl bg-leaf-50 p-3.5">
      <p className="flex items-center gap-2 text-sm text-leaf-800">
        <Truck className="h-4 w-4" />
        {left > 0 ? (
          <>
            ซื้ออีก <b>{formatBaht(left)}</b> รับสิทธิ์ส่งฟรี
          </>
        ) : (
          <b>ยินดีด้วย! คุณได้รับสิทธิ์ส่งฟรี 🎉</b>
        )}
      </p>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-leaf-400 to-leaf-600" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
      </div>
    </div>
  );
}

export function CartDrawer() {
  const { cartOpen } = useUI();
  const lines = useCart();
  const total = cartTotal(lines);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && ui.closeCart();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cartOpen]);

  return (
    <AnimatePresence>
      {cartOpen && (
        <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-leaf-900/35 backdrop-blur-sm" onClick={ui.closeCart} />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-lift"
          >
            <div className="flex items-center justify-between border-b border-leaf-900/5 px-6 py-5">
              <h2 className="font-display text-xl font-semibold text-leaf-900">ตะกร้าของคุณ</h2>
              <button onClick={ui.closeCart} className="rounded-full p-2 hover:bg-leaf-50" aria-label="ปิด">
                <X className="h-5 w-5" />
              </button>
            </div>
            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                <motion.div initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} className="flex h-20 w-20 items-center justify-center rounded-3xl bg-leaf-50 text-leaf-500">
                  <ShoppingBag className="h-9 w-9" />
                </motion.div>
                <p className="font-display text-lg text-leaf-900">ตะกร้ายังว่างอยู่</p>
                <Link href="/products" onClick={ui.closeCart} className="rounded-full bg-leaf-700 px-5 py-2.5 text-sm font-medium text-cream-50">
                  เลือกชาที่ชอบ
                </Link>
              </div>
            ) : (
              <>
                <div className="px-6 pt-4">
                  <FreeShippingBar total={total} />
                </div>
                <ul className="flex-1 space-y-3 overflow-y-auto px-6 py-4 scrollbar-thin">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li
                        key={l.product.id}
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }}
                        className="flex gap-4 rounded-3xl bg-white p-3 ring-1 ring-leaf-900/5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.product.image_url} alt="" className="h-20 w-20 rounded-2xl object-cover" />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <Link href={`/products/${l.product.id}`} onClick={ui.closeCart} className="line-clamp-2 text-sm font-medium hover:text-leaf-700">
                            {l.product.name}
                          </Link>
                          <p className="mt-0.5 text-sm text-ink/50">{formatBaht(l.product.price)}</p>
                          <div className="mt-auto flex items-center justify-between pt-2">
                            <QtyStepper size="sm" value={l.qty} max={l.product.stock} onChange={(n) => cart.setQty(l.product.id, n)} />
                            <button onClick={() => cart.remove(l.product.id)} className="rounded-full p-2 text-ink/40 transition hover:bg-rose-50 hover:text-rose-600" aria-label="ลบ">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
                <div className="space-y-4 border-t border-leaf-900/5 bg-white/70 px-6 py-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-ink/60">ยอดรวมสินค้า</span>
                    <motion.span key={total} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="font-display text-2xl font-semibold text-leaf-900">
                      {formatBaht(total)}
                    </motion.span>
                  </div>
                  <Link
                    href="/checkout"
                    onClick={ui.closeCart}
                    className="flex h-13 w-full items-center justify-center rounded-full bg-leaf-700 font-medium text-cream-50 shadow-soft transition hover:bg-leaf-800"
                  >
                    ไปชำระเงิน
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
