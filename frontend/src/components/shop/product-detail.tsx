"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, Leaf, MessageCircle, RotateCcw, ShoppingBag, Truck } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { cart, ui } from "@/lib/store";
import { useApi } from "@/lib/use-api";
import { formatBaht } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton, staggerParent } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { ProductCard } from "./product-card";
import { QtyStepper } from "./qty-stepper";

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const productId = Number(id);
  const { data: p, error, loading } = useApi(() => api.product(productId), [productId]);
  const related = useApi(() => (p ? api.products({ category_id: p.category_id, limit: 5 }) : Promise.resolve(undefined)), [p?.category_id]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [zoom, setZoom] = useState({ x: 50, y: 50, on: false });
  const toast = useToast();

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <EmptyState icon={<Leaf className="h-7 w-7" />} title="ไม่พบสินค้านี้">
          <Link href="/products" className="text-leaf-700 underline">กลับไปหน้าสินค้า</Link>
        </EmptyState>
      </div>
    );
  }

  if (loading || !p) {
    return (
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-10 lg:grid-cols-2 lg:px-8">
        <Skeleton className="aspect-square rounded-[36px]" />
        <div className="space-y-4 pt-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-12 w-4/5" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  const addToCart = () => {
    cart.add(p, qty);
    setAdded(true);
    toast(`เพิ่ม ${qty} ชิ้นลงตะกร้าแล้ว`);
    setTimeout(() => setAdded(false), 1600);
  };

  const others = (related.data?.data ?? []).filter((r) => r.id !== p.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-4 lg:px-8">
      <Link href="/products" className="group mb-6 inline-flex items-center gap-1 text-sm text-ink/55 hover:text-leaf-700">
        <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" /> สินค้าทั้งหมด
      </Link>
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <div
            className="relative aspect-square cursor-zoom-in overflow-hidden rounded-[36px] bg-cream-100 shadow-lift ring-1 ring-leaf-900/5"
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, on: true });
            }}
            onMouseLeave={() => setZoom((z) => ({ ...z, on: false }))}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.image_url}
              alt={p.name}
              className="h-full w-full object-cover transition-transform duration-300 ease-out"
              style={{ transformOrigin: `${zoom.x}% ${zoom.y}%`, transform: zoom.on ? "scale(1.6)" : "scale(1)" }}
            />
          </div>
        </motion.div>

        <motion.div initial="hidden" animate="show" variants={staggerParent} className="lg:pt-6">
          {[
            <p key="c" className="text-sm font-semibold uppercase tracking-[0.18em] text-tea">{p.category_name}</p>,
            <h1 key="n" className="mt-3 font-display text-4xl font-semibold leading-tight text-leaf-900 sm:text-5xl">{p.name}</h1>,
            <div key="p" className="mt-5 flex items-center gap-4">
              <span className="font-display text-4xl font-semibold text-leaf-800">{formatBaht(p.price)}</span>
              {p.in_stock ? (
                <span className={`rounded-full px-3 py-1 text-sm font-medium ${p.stock <= 10 ? "bg-amber-100 text-amber-800" : "bg-leaf-100 text-leaf-800"}`}>
                  {p.stock <= 10 ? `เหลือเพียง ${p.stock} ชิ้น` : "มีสินค้าพร้อมส่ง"}
                </span>
              ) : (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-medium text-rose-700">สินค้าหมดชั่วคราว</span>
              )}
            </div>,
            <p key="d" className="mt-6 text-lg leading-relaxed text-ink/70">{p.description}</p>,
            <div key="a" className="mt-8 flex flex-wrap items-center gap-3">
              {p.in_stock && <QtyStepper value={qty} max={p.stock} onChange={(n) => setQty(Math.max(1, n))} />}
              <Button size="lg" onClick={addToCart} disabled={!p.in_stock} className="min-w-52">
                <AnimatePresence mode="wait" initial={false}>
                  {added ? (
                    <motion.span key="ok" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="flex items-center gap-2">
                      <Check className="h-5 w-5" /> เพิ่มแล้ว
                    </motion.span>
                  ) : (
                    <motion.span key="add" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="flex items-center gap-2">
                      <ShoppingBag className="h-5 w-5" /> {p.in_stock ? "ใส่ตะกร้า" : "สินค้าหมด"}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Button>
              {added && (
                <motion.button initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} onClick={ui.openCart} className="text-sm font-medium text-leaf-700 underline underline-offset-4">
                  ดูตะกร้า
                </motion.button>
              )}
            </div>,
            <div key="perks" className="mt-10 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-leaf-900/5">
                <Truck className="h-5 w-5 text-leaf-600" />
                <span className="text-sm">ส่งฟรีเมื่อซื้อครบ 800 บาท</span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-leaf-900/5">
                <RotateCcw className="h-5 w-5 text-leaf-600" />
                <span className="text-sm">คืนได้ภายใน 7 วัน (ยังไม่เปิดซีล)</span>
              </div>
            </div>,
            <button
              key="ask"
              onClick={() => ui.toggleChat(true)}
              className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-leaf-50 to-cream-100 p-4 text-left ring-1 ring-leaf-900/5 transition hover:shadow-soft"
            >
              <MessageCircle className="h-5 w-5 text-leaf-600" />
              <span className="text-sm">
                มีคำถามเกี่ยวกับสินค้านี้? <b className="text-leaf-800">ถามผู้ช่วย AI</b> เช่น วิธีชง หรือเหมาะกับใคร
              </span>
            </button>,
          ].map((el, i) => (
            <motion.div key={i} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } }}>
              {el}
            </motion.div>
          ))}
        </motion.div>
      </div>

      {others.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-display text-3xl font-semibold text-leaf-900">สินค้าในหมวดเดียวกัน</h2>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={staggerParent} className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
            {others.map((r) => (
              <ProductCard key={r.id} product={r} />
            ))}
          </motion.div>
        </section>
      )}
    </div>
  );
}
