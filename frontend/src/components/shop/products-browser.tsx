"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, SlidersHorizontal, X, SearchX } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/format";
import { EmptyState, ErrorNote, staggerParent } from "@/components/ui/misc";
import { ProductCard, ProductCardSkeleton } from "./product-card";

type Sort = "recommended" | "price-asc" | "price-desc" | "name";
const SORTS: { value: Sort; label: string }[] = [
  { value: "recommended", label: "แนะนำ" },
  { value: "price-asc", label: "ราคาต่ำ → สูง" },
  { value: "price-desc", label: "ราคาสูง → ต่ำ" },
  { value: "name", label: "ชื่อ ก–ฮ" },
];

/** Catalog with instant client-side filtering (the shop has a few dozen products). */
export function ProductsBrowser() {
  const router = useRouter();
  const params = useSearchParams();
  const category = Number(params.get("category") ?? 0);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [sort, setSort] = useState<Sort>("recommended");
  const [inStockOnly, setInStockOnly] = useState(false);
  const q = useDeferredValue(query.trim().toLowerCase());

  const products = useApi(() => api.products({ limit: 100 }), []);
  const categories = useApi(() => api.categories(), []);

  const list = useMemo(() => {
    let items = products.data?.data ?? [];
    if (category) items = items.filter((p) => p.category_id === category);
    if (inStockOnly) items = items.filter((p) => p.in_stock);
    if (q) items = items.filter((p) => `${p.name} ${p.description} ${p.sku} ${p.category_name}`.toLowerCase().includes(q));
    const sorted = [...items];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name, "th"));
    return sorted;
  }, [products.data, category, inStockOnly, q, sort]);

  const setCategory = (id: number) => {
    const next = new URLSearchParams(params);
    if (id) next.set("category", String(id));
    else next.delete("category");
    router.replace(`/products${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const tabs = [{ id: 0, name: "ทั้งหมด" }, ...(categories.data?.data ?? [])];

  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 lg:px-8">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-tea">Shop</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-leaf-900 sm:text-5xl">สินค้าทั้งหมด</h1>
        <p className="mt-3 text-ink/60">ใบชา ชาพร้อมดื่ม อุปกรณ์ และของว่างคู่ชา คัดมาให้แล้ว</p>
      </motion.div>

      <div className="sticky top-[76px] z-30 -mx-5 mb-8 px-5 py-3 lg:-mx-8 lg:px-8">
        <div className="glass flex flex-col gap-3 rounded-[28px] p-3 shadow-soft ring-1 ring-leaf-900/5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/35" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชา เช่น อู่หลง มัทฉะ คาโมมายล์..."
              className="h-12 w-full rounded-full bg-white pl-12 pr-10 text-[15px] outline-none ring-1 ring-leaf-900/10 transition focus:ring-2 focus:ring-leaf-400"
            />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink/40 hover:bg-leaf-50" aria-label="ล้างคำค้น">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="ml-2 hidden h-4 w-4 text-ink/40 sm:block" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-12 rounded-full bg-white px-4 text-sm outline-none ring-1 ring-leaf-900/10 focus:ring-2 focus:ring-leaf-400"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <label className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm ring-1 ring-leaf-900/10">
              <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} className="h-4 w-4 accent-leaf-600" />
              มีสินค้า
            </label>
          </div>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setCategory(t.id)}
              className={cn("relative shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors", category === t.id ? "text-cream-50" : "bg-white/70 text-ink/70 hover:text-leaf-800")}
            >
              {category === t.id && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-leaf-700 shadow-soft" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative">{t.name}</span>
            </button>
          ))}
        </div>
      </div>

      {products.error && <ErrorNote message={products.error} onRetry={products.reload} />}

      {!products.loading && <p className="mb-6 text-sm text-ink/50">พบ {list.length} รายการ</p>}

      {products.loading && !products.data ? (
        <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : list.length === 0 && !products.error ? (
        <EmptyState icon={<SearchX className="h-7 w-7" />} title="ไม่พบสินค้าที่ค้นหา">
          ลองใช้คำอื่น หรือถามผู้ช่วย AI ให้ช่วยแนะนำก็ได้นะคะ
        </EmptyState>
      ) : (
        <motion.div key={category} initial="hidden" animate="show" variants={staggerParent} className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {list.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
