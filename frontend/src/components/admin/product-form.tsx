"use client";

import { AnimatePresence, motion } from "motion/react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { cn, formatBaht } from "@/lib/format";
import type { AdminProduct, Category } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { Toggle } from "./ui";

type Draft = {
  sku: string;
  name: string;
  description: string;
  category_id: string;
  price: string;
  cost_price: string;
  stock: string;
  is_active: boolean;
};

const toDraft = (p: AdminProduct | null, categories: Category[]): Draft => ({
  sku: p?.sku ?? "",
  name: p?.name ?? "",
  description: p?.description ?? "",
  category_id: String(p?.category_id ?? categories[0]?.id ?? ""),
  price: p ? String(p.price) : "",
  cost_price: p ? String(p.cost_price) : "",
  stock: p ? String(p.stock) : "0",
  is_active: p?.is_active ?? true,
});

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Create/edit product dialog. `product === undefined` → closed, `null` → new product.
 * The image is uploaded after the product is saved (the upload endpoint needs its id).
 */
export function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: AdminProduct | null | undefined;
  categories: Category[];
  onClose: () => void;
  onSaved: (p: AdminProduct) => void;
}) {
  const open = product !== undefined;
  return (
    <Modal open={open} onClose={onClose} title={product ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"} className="sm:max-w-2xl">
      {open && <ProductForm key={product?.id ?? "new"} product={product} categories={categories} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ProductForm({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: AdminProduct | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (p: AdminProduct) => void;
}) {
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => toDraft(product, categories));
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Revoke each preview URL once it is replaced or the form unmounts.
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function pick(f: File | undefined) {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return toast("รองรับเฉพาะไฟล์ JPG, PNG, WEBP หรือ GIF", "error");
    if (f.size > MAX_IMAGE) return toast("ไฟล์รูปต้องไม่เกิน 5 MB", "error");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function clearFile() {
    setFile(null);
    setPreview(null);
    if (input.current) input.current.value = "";
  }

  const price = Number(d.price);
  const cost = Number(d.cost_price);
  const margin = price > 0 && d.cost_price !== "" ? ((price - cost) / price) * 100 : null;

  function validate() {
    const e: typeof errors = {};
    if (!d.sku.trim()) e.sku = "กรุณากรอก SKU";
    if (!d.name.trim()) e.name = "กรุณากรอกชื่อสินค้า";
    if (!d.category_id) e.category_id = "กรุณาเลือกหมวดหมู่";
    if (!(price > 0)) e.price = "ราคาต้องมากกว่า 0";
    if (d.cost_price === "" || cost < 0 || Number.isNaN(cost)) e.cost_price = "กรุณากรอกต้นทุน (0 ขึ้นไป)";
    const stock = Number(d.stock);
    if (!Number.isInteger(stock) || stock < 0) e.stock = "สต็อกต้องเป็นจำนวนเต็ม 0 ขึ้นไป";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const body: Partial<AdminProduct> = {
      sku: d.sku.trim(),
      name: d.name.trim(),
      description: d.description.trim(),
      category_id: Number(d.category_id),
      price,
      cost_price: cost,
      stock: Number(d.stock),
      is_active: d.is_active,
    };
    try {
      let saved = product ? await api.admin.updateProduct(product.id, body) : await api.admin.createProduct(body);
      if (file) {
        try {
          saved = await api.admin.uploadImage(saved.id, file);
        } catch (err) {
          toast(`บันทึกสินค้าแล้ว แต่อัปโหลดรูปไม่สำเร็จ: ${(err as Error).message}`, "error");
        }
      }
      toast(product ? "บันทึกการแก้ไขแล้ว" : "เพิ่มสินค้าใหม่แล้ว", "success");
      onSaved(saved);
      onClose();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  const shown = preview ?? product?.image_url ?? null;

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
        {/* image drop zone */}
        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink/75">รูปสินค้า</span>
          <motion.div
            role="button"
            tabIndex={0}
            aria-label="เลือกหรือลากรูปสินค้ามาวาง"
            onClick={() => input.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files[0]);
            }}
            animate={{ scale: dragging ? 1.03 : 1 }}
            className={cn(
              "group relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed transition-colors",
              dragging ? "border-leaf-500 bg-leaf-50" : "border-leaf-900/15 bg-white/70 hover:border-leaf-400",
            )}
          >
            <AnimatePresence mode="wait">
              {shown ? (
                <motion.div key={shown} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shown} alt="ตัวอย่างรูปสินค้า" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-leaf-900/45 text-sm font-medium text-cream-50 opacity-0 transition group-hover:opacity-100">
                    <ImagePlus className="mr-1.5 h-4 w-4" /> เปลี่ยนรูป
                  </div>
                </motion.div>
              ) : (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-2 px-4 text-center">
                  <motion.span animate={{ y: dragging ? -4 : 0 }} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-600">
                    <UploadCloud className="h-6 w-6" />
                  </motion.span>
                  <p className="text-sm font-medium text-leaf-800">ลากรูปมาวาง</p>
                  <p className="text-xs text-ink/45">หรือคลิกเพื่อเลือกไฟล์ (≤ 5 MB)</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          {file && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink/55">
              <span className="truncate">{file.name}</span>
              <button type="button" onClick={clearFile} className="flex shrink-0 items-center gap-1 text-rose-600 hover:underline">
                <Trash2 className="h-3.5 w-3.5" /> ไม่ใช้รูปนี้
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <Input label="SKU" value={d.sku} onChange={(e) => set("sku", e.target.value)} error={errors.sku} placeholder="TEA-001" />
            <Input label="ชื่อสินค้า" value={d.name} onChange={(e) => set("name", e.target.value)} error={errors.name} placeholder="ชาเขียวมัทฉะ" />
          </div>
          <Select label="หมวดหมู่" value={d.category_id} onChange={(e) => set("category_id", e.target.value)} error={errors.category_id}>
            {categories.length === 0 && <option value="">— ยังไม่มีหมวดหมู่ —</option>}
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Textarea label="รายละเอียด" value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="เล่ารสชาติ กลิ่น และวิธีชง" rows={3} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="ราคาขาย (บาท)" type="number" min={0} step="any" inputMode="decimal" value={d.price} onChange={(e) => set("price", e.target.value)} error={errors.price} />
        <Input label="ต้นทุน (บาท)" type="number" min={0} step="any" inputMode="decimal" value={d.cost_price} onChange={(e) => set("cost_price", e.target.value)} error={errors.cost_price} />
        <Input label="สต็อก (ชิ้น)" type="number" min={0} step={1} inputMode="numeric" value={d.stock} onChange={(e) => set("stock", e.target.value)} error={errors.stock} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream-100 px-4 py-3">
        <Toggle checked={d.is_active} onChange={(v) => set("is_active", v)} label={d.is_active ? "เปิดขายบนหน้าร้าน" : "ซ่อนจากหน้าร้าน"} />
        {margin !== null && (
          <p className="text-sm text-ink/60">
            กำไร/ชิ้น <span className="font-semibold text-leaf-800">{formatBaht(price - cost)}</span> · มาร์จิ้น{" "}
            <span className={cn("font-semibold", margin < 20 ? "text-rose-600" : "text-leaf-700")}>{margin.toFixed(1)}%</span>
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          ยกเลิก
        </Button>
        <Button type="submit" loading={saving}>
          {product ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}
        </Button>
      </div>
    </form>
  );
}

export function CategoryModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: Category) => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("กรุณากรอกชื่อหมวดหมู่");
    setSaving(true);
    try {
      const c = await api.admin.createCategory({ name: name.trim(), description: description.trim() });
      toast(`เพิ่มหมวดหมู่ “${c.name}” แล้ว`, "success");
      onCreated(c);
      setName("");
      setDescription("");
      onClose();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="เพิ่มหมวดหมู่">
      <form onSubmit={save} className="space-y-4">
        <Input
          label="ชื่อหมวดหมู่"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(undefined);
          }}
          error={error}
          placeholder="เช่น ชาสมุนไพร"
          autoFocus
        />
        <Textarea label="คำอธิบาย (ไม่บังคับ)" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button type="submit" loading={saving}>
            เพิ่มหมวดหมู่
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Generic confirm dialog. */
export function ConfirmModal({
  open,
  title,
  children,
  confirmLabel,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-6">
        <div className="text-[15px] text-ink/65">{children}</div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="danger" loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
