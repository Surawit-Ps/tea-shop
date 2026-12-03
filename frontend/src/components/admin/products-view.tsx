"use client";

import { AnimatePresence, motion } from "motion/react";
import { EyeOff, FolderPlus, Minus, PackageSearch, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn, formatBaht, formatNumber } from "@/lib/format";
import type { AdminProduct } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CategoryModal, ConfirmModal, ProductFormModal } from "./product-form";
import { AdminError, PageHeader, ProductThumb, SearchBox, useDebounced } from "./ui";

type Visibility = "all" | "active" | "inactive" | "low";
const LOW = 10;

export function ProductsView() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [visibility, setVisibility] = useState<Visibility>("all");
  const query = useDebounced(q.trim(), 300);

  const products = useApi(() => api.admin.products({ q: query, category_id: category ?? undefined }), [query, category]);
  const categories = useApi(() => api.admin.categories(), []);

  // transient dialogs close when the page is hidden (Activity)
  const [editing, setEditing] = useState<AdminProduct | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);
  const [catOpen, setCatOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [stockBusy, setStockBusy] = useState<number | null>(null);
  useLayoutEffect(
    () => () => {
      setEditing(undefined);
      setDeleting(null);
      setCatOpen(false);
    },
    [],
  );

  const all = products.data?.data ?? [];
  const list = all.filter((p) =>
    visibility === "active" ? p.is_active : visibility === "inactive" ? !p.is_active : visibility === "low" ? p.stock <= LOW : true,
  );
  const cats = categories.data?.data ?? [];

  const replace = (p: AdminProduct) =>
    products.setData((d) => (d ? { ...d, data: d.data.map((x) => (x.id === p.id ? p : x)) } : d));

  async function adjust(p: AdminProduct, delta: number) {
    if (p.stock + delta < 0) return;
    setStockBusy(p.id);
    try {
      replace(await api.admin.adjustStock(p.id, delta));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setStockBusy(null);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.admin.deleteProduct(deleting.id);
      toast(`ลบ “${deleting.name}” แล้ว`, "success");
      setDeleting(null);
      products.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  const counts = {
    all: all.length,
    active: all.filter((p) => p.is_active).length,
    inactive: all.filter((p) => !p.is_active).length,
    low: all.filter((p) => p.stock <= LOW).length,
  };

  return (
    <div>
      <PageHeader
        eyebrow="คลังสินค้า"
        title="สินค้า"
        description="จัดการรายการสินค้า ราคา ต้นทุน และสต็อก สินค้าที่มีประวัติการสั่งซื้อจะถูกซ่อนแทนการลบถาวร"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setCatOpen(true)}>
              <FolderPlus className="h-4 w-4" /> เพิ่มหมวดหมู่
            </Button>
            <Button size="sm" onClick={() => setEditing(null)}>
              <Plus className="h-4 w-4" /> เพิ่มสินค้า
            </Button>
          </>
        }
      />

      {/* toolbar */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <SearchBox value={q} onChange={setQ} label="ค้นหาสินค้า" placeholder="ค้นหาชื่อ SKU หรือรายละเอียด…" icon={<Search className="h-4 w-4" />} className="md:max-w-sm md:flex-1" />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองตามสถานะ">
            {(
              [
                ["all", "ทั้งหมด"],
                ["active", "เปิดขาย"],
                ["inactive", "ซ่อนอยู่"],
                ["low", "ใกล้หมด"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setVisibility(v)}
                aria-pressed={visibility === v}
                className={cn(
                  "relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                  visibility === v ? "text-cream-50" : "text-ink/60 hover:bg-cream-200/70",
                )}
              >
                {visibility === v && <motion.span layoutId="product-visibility" className="absolute inset-0 rounded-full bg-leaf-700" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative">
                  {label} <span className="opacity-60">{counts[v]}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin" role="group" aria-label="กรองตามหมวดหมู่">
          <CategoryChip active={category === null} onClick={() => setCategory(null)}>
            ทุกหมวดหมู่
          </CategoryChip>
          {categories.loading && !categories.data
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-28 shrink-0 rounded-full" />)
            : cats.map((c) => (
                <CategoryChip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
                  {c.name}
                </CategoryChip>
              ))}
        </div>
      </div>

      {products.error && !products.data ? (
        <AdminError message={products.error} onRetry={products.reload} />
      ) : !products.data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-56 rounded-3xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={<PackageSearch className="h-7 w-7" />} title="ไม่พบสินค้า">
          ลองเปลี่ยนคำค้นหาหรือตัวกรอง หรือเพิ่มสินค้าใหม่เข้าร้าน
        </EmptyState>
      ) : (
        <motion.div layout className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", products.loading && "opacity-60")}>
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((p, i) => (
              <ProductCard
                key={p.id}
                p={p}
                index={i}
                busy={stockBusy === p.id}
                onEdit={() => setEditing(p)}
                onDelete={() => setDeleting(p)}
                onAdjust={(delta) => adjust(p, delta)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <ProductFormModal
        product={editing}
        categories={cats}
        onClose={() => setEditing(undefined)}
        onSaved={() => products.reload()}
      />
      <CategoryModal open={catOpen} onClose={() => setCatOpen(false)} onCreated={() => categories.reload()} />
      <ConfirmModal
        open={!!deleting}
        title="ลบสินค้านี้?"
        confirmLabel="ลบสินค้า"
        busy={deleteBusy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      >
        <p>
          ต้องการลบ <strong className="text-leaf-900">{deleting?.name}</strong> ใช่หรือไม่?
        </p>
        <p className="mt-2 text-sm text-ink/50">หากสินค้านี้เคยมีคำสั่งซื้อ ระบบจะซ่อนสินค้าจากหน้าร้านแทนการลบถาวรเพื่อเก็บประวัติไว้</p>
      </ConfirmModal>
    </div>
  );
}

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium ring-1 transition",
        active ? "bg-leaf-50 text-leaf-800 ring-leaf-400" : "bg-white/70 text-ink/60 ring-leaf-900/10 hover:text-ink hover:ring-leaf-900/25",
      )}
    >
      {children}
    </button>
  );
}

function ProductCard({
  p,
  index,
  busy,
  onEdit,
  onDelete,
  onAdjust,
}: {
  p: AdminProduct;
  index: number;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAdjust: (delta: number) => void;
}) {
  const margin = p.price > 0 ? ((p.price - p.cost_price) / p.price) * 100 : 0;
  const low = p.stock <= LOW;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: Math.min(index * 0.03, 0.3) } }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -4 }}
      className={cn(
        "group flex flex-col rounded-3xl bg-white/85 p-4 shadow-soft ring-1 ring-leaf-900/5 transition-shadow hover:shadow-lift",
        !p.is_active && "bg-white/55",
      )}
    >
      <div className="flex gap-4">
        <div className="relative">
          <ProductThumb src={p.image_url} alt={p.name} className={cn("h-24 w-24", !p.is_active && "opacity-50 grayscale")} />
          {!p.is_active && (
            <span className="absolute -bottom-1.5 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-medium text-white">
              <EyeOff className="h-3 w-3" /> ซ่อนอยู่
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink/40">{p.sku}</p>
            <div className="-mr-1 -mt-1 flex opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button onClick={onEdit} aria-label={`แก้ไข ${p.name}`} className="rounded-lg p-1.5 text-ink/50 transition hover:bg-leaf-50 hover:text-leaf-700">
                <Pencil className="h-4 w-4" />
              </button>
              <button onClick={onDelete} aria-label={`ลบ ${p.name}`} className="rounded-lg p-1.5 text-ink/50 transition hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <h3 className="mt-0.5 line-clamp-2 font-medium leading-snug text-ink/90">{p.name}</h3>
          <p className="mt-1 truncate text-xs text-ink/45">{p.category_name}</p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-cream-100/70 p-3 text-center">
        <div>
          <dt className="text-[11px] text-ink/45">ราคา</dt>
          <dd className="text-sm font-semibold text-leaf-900">{formatBaht(p.price)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-ink/45">ต้นทุน</dt>
          <dd className="text-sm font-medium text-ink/70">{formatBaht(p.cost_price)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-ink/45">มาร์จิ้น</dt>
          <dd className={cn("text-sm font-semibold", margin < 20 ? "text-rose-600" : margin < 40 ? "text-tea" : "text-leaf-700")}>{margin.toFixed(0)}%</dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between gap-3">
        <motion.span
          key={p.stock}
          initial={{ scale: 1.25 }}
          animate={{ scale: 1 }}
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
            p.stock === 0 ? "bg-rose-600 text-white ring-rose-600" : low ? "bg-rose-50 text-rose-600 ring-rose-200" : "bg-leaf-50 text-leaf-700 ring-leaf-200",
          )}
        >
          {p.stock === 0 ? "สินค้าหมด" : `คงเหลือ ${formatNumber(p.stock)} ชิ้น`}
        </motion.span>
        <div className="flex items-center gap-1 rounded-full bg-cream-100 p-1">
          <button
            onClick={() => onAdjust(-1)}
            disabled={busy || p.stock === 0}
            aria-label={`ลดสต็อก ${p.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink/60 transition hover:bg-white hover:text-rose-600 disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onAdjust(1)}
            disabled={busy}
            aria-label={`เพิ่มสต็อก ${p.name}`}
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink/60 transition hover:bg-white hover:text-leaf-700 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onAdjust(10)}
            disabled={busy}
            aria-label={`เพิ่มสต็อก ${p.name} 10 ชิ้น`}
            className="h-7 rounded-full px-2 text-xs font-semibold text-leaf-700 transition hover:bg-white disabled:opacity-40"
          >
            +10
          </button>
        </div>
      </div>
    </motion.article>
  );
}
