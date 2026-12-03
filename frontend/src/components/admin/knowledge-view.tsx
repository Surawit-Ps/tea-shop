"use client";

import { AnimatePresence, motion } from "motion/react";
import { BookOpenText, ChevronDown, FileText, Globe, Layers, Lock, Plus, RefreshCcw, Search, Sparkles, Trash2 } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn, formatDate, formatNumber } from "@/lib/format";
import type { Audience, KnowledgeDocument, ScoredChunk } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ConfirmModal } from "./product-form";
import { AdminError, Card, CardTitle, PageHeader } from "./ui";

type Filter = "all" | Audience;

export function AudienceBadge({ audience }: { audience: Audience }) {
  return audience === "internal" ? (
    <Badge className="bg-amber-50 text-amber-800 ring-amber-200">
      <Lock className="h-3 w-3" /> ภายใน
    </Badge>
  ) : (
    <Badge className="bg-leaf-50 text-leaf-800 ring-leaf-200">
      <Globe className="h-3 w-3" /> สาธารณะ
    </Badge>
  );
}

export function KnowledgeView() {
  const toast = useToast();
  const docs = useApi(() => api.admin.documents(), []);
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<KnowledgeDocument | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  useLayoutEffect(
    () => () => {
      setAdding(false);
      setDeleting(null);
    },
    [],
  );

  const all = docs.data?.data ?? [];
  const list = filter === "all" ? all : all.filter((d) => d.audience === filter);
  const chunks = all.reduce((n, d) => n + d.chunks, 0);

  async function reindex() {
    setReindexing(true);
    try {
      const r = await api.admin.reindex();
      toast(`สร้างดัชนีใหม่แล้ว ${formatNumber(r.reindexed_documents)} เอกสาร`, "success");
      docs.reload();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setReindexing(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.admin.deleteDocument(deleting.id);
      docs.setData((d) => (d ? { ...d, data: d.data.filter((x) => x.id !== deleting.id) } : d));
      toast("ลบเอกสารแล้ว", "success");
      setDeleting(null);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="RAG"
        title="ฐานความรู้"
        description="เอกสารที่ผู้ช่วย AI ใช้ตอบคำถาม เอกสาร “สาธารณะ” ใช้ตอบลูกค้าหน้าร้าน ส่วน “ภายใน” ใช้เฉพาะหลังร้าน"
        actions={
          <>
            <Button variant="outline" size="sm" loading={reindexing} onClick={reindex}>
              {!reindexing && <RefreshCcw className="h-4 w-4" />} สร้างดัชนีใหม่
            </Button>
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> เพิ่มเอกสาร
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full bg-cream-200/70 p-1 ring-1 ring-leaf-900/5" role="group" aria-label="กรองตามกลุ่มผู้อ่าน">
              {(
                [
                  ["all", "ทั้งหมด"],
                  ["public", "สาธารณะ"],
                  ["internal", "ภายใน"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setFilter(v)}
                  aria-pressed={filter === v}
                  className={cn("relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors", filter === v ? "text-leaf-900" : "text-ink/50 hover:text-ink/80")}
                >
                  {filter === v && <motion.span layoutId="kb-filter" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            {docs.data && (
              <p className="flex items-center gap-3 text-xs text-ink/50">
                <span className="flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" /> {formatNumber(all.length)} เอกสาร
                </span>
                <span className="flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" /> {formatNumber(chunks)} ชิ้นส่วน
                </span>
              </p>
            )}
          </div>

          {docs.error && !docs.data ? (
            <AdminError message={docs.error} onRetry={docs.reload} />
          ) : !docs.data ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-20 rounded-3xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={<BookOpenText className="h-7 w-7" />} title="ยังไม่มีเอกสาร">
              เพิ่มนโยบายร้าน วิธีชงชา หรือข้อมูลซัพพลายเออร์ เพื่อให้ผู้ช่วย AI ตอบได้แม่นยำขึ้น
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {list.map((d, i) => {
                  const open = expanded === d.id;
                  return (
                    <motion.li
                      key={d.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i * 0.03, 0.3) } }}
                      exit={{ opacity: 0, x: -20 }}
                      className="overflow-hidden rounded-3xl bg-white/85 shadow-soft ring-1 ring-leaf-900/5"
                    >
                      <div className="flex items-start gap-3 p-4 sm:p-5">
                        <button onClick={() => setExpanded(open ? null : d.id)} aria-expanded={open} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                          <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl", d.audience === "internal" ? "bg-amber-50 text-amber-700" : "bg-leaf-50 text-leaf-600")}>
                            <FileText className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-ink/90">{d.title}</span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink/45">
                              <AudienceBadge audience={d.audience} />
                              <span>{formatNumber(d.chunks)} ชิ้นส่วน</span>
                              <span>·</span>
                              <span>{formatDate(d.created_at)}</span>
                              {d.source && d.source !== "manual" && (
                                <>
                                  <span>·</span>
                                  <span>{d.source}</span>
                                </>
                              )}
                            </span>
                          </span>
                          <ChevronDown className={cn("mt-2 h-4 w-4 shrink-0 text-ink/40 transition-transform", open && "rotate-180")} />
                        </button>
                        <button onClick={() => setDeleting(d)} aria-label={`ลบเอกสาร ${d.title}`} className="rounded-xl p-2 text-ink/40 transition hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                            <div className="mx-4 mb-4 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-cream-100/80 p-4 text-sm leading-relaxed text-ink/75 scrollbar-thin sm:mx-5 sm:mb-5">
                              {d.content}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <SearchTester />
        </div>
      </div>

      <AddDocumentModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(d) => docs.setData((prev) => (prev ? { ...prev, data: [d, ...prev.data] } : prev))}
      />
      <ConfirmModal open={!!deleting} title="ลบเอกสารนี้?" confirmLabel="ลบเอกสาร" busy={deleteBusy} onConfirm={remove} onClose={() => setDeleting(null)}>
        <p>
          ต้องการลบ <strong className="text-leaf-900">{deleting?.title}</strong> ออกจากฐานความรู้ใช่หรือไม่? ผู้ช่วย AI จะไม่ใช้ข้อมูลนี้ตอบอีก
        </p>
      </ConfirmModal>
    </div>
  );
}

function SearchTester() {
  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState(5);
  const [hits, setHits] = useState<ScoredChunk[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.admin.search(query.trim(), topK);
      setHits(r.data ?? []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const max = Math.max(0.0001, ...(hits ?? []).map((h) => h.score));

  return (
    <Card>
      <CardTitle icon={<Sparkles className="h-4 w-4" />} title="ทดสอบค้นหาเชิงความหมาย" />
      <form onSubmit={search} className="space-y-3">
        <label className="relative block">
          <span className="sr-only">คำค้นหา</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="เช่น ส่งของกี่วัน, ชาเขียวชงยังไง"
            className="h-11 w-full rounded-full border border-leaf-900/10 bg-white pl-11 pr-4 text-[15px] transition placeholder:text-ink/35 focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-200/60"
          />
        </label>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-ink/55">
            จำนวนผลลัพธ์
            <select value={topK} onChange={(e) => setTopK(Number(e.target.value))} className="rounded-full border border-leaf-900/10 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-leaf-300">
              {[3, 5, 8, 10].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" size="sm" loading={busy} disabled={!query.trim()} className="ml-auto">
            ค้นหา
          </Button>
        </div>
      </form>

      <div className="mt-5">
        {error ? (
          <AdminError message={error} />
        ) : hits === null ? (
          <p className="rounded-2xl bg-cream-100/70 px-4 py-6 text-center text-sm text-ink/45">พิมพ์คำถามเพื่อดูว่าผู้ช่วย AI จะดึงเนื้อหาส่วนไหนมาตอบ</p>
        ) : hits.length === 0 ? (
          <p className="rounded-2xl bg-cream-100/70 px-4 py-6 text-center text-sm text-ink/45">ไม่พบเนื้อหาที่เกี่ยวข้อง</p>
        ) : (
          <ul className="max-h-[60vh] space-y-3 overflow-y-auto pr-1 scrollbar-thin">
            <AnimatePresence mode="popLayout">
              {hits.map((h, i) => (
                <motion.li
                  key={`${query}-${h.document_id}-${i}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.06 } }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl bg-cream-100/70 p-3.5"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-leaf-900">{h.title}</span>
                    <AudienceBadge audience={h.audience} />
                  </div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-300/60">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-leaf-300 to-leaf-600"
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(0, (h.score / max) * 100)}%` }}
                        transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                    <span className="w-12 text-right text-xs font-semibold tabular-nums text-leaf-700">{h.score.toFixed(3)}</span>
                  </div>
                  <p className="line-clamp-4 text-xs leading-relaxed text-ink/60">{h.content}</p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </Card>
  );
}

function AddDocumentModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (d: KnowledgeDocument) => void }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<Audience>("public");
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs = { title: title.trim() ? undefined : "กรุณากรอกหัวข้อ", content: content.trim() ? undefined : "กรุณากรอกเนื้อหา" };
    setErrors(errs);
    if (errs.title || errs.content) return;
    setSaving(true);
    try {
      const d = await api.admin.addDocument({ title: title.trim(), content: content.trim(), audience });
      toast(`เพิ่ม “${d.title}” แล้ว (${d.chunks} ชิ้นส่วน)`, "success");
      onCreated(d);
      setTitle("");
      setContent("");
      setAudience("public");
      onClose();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="เพิ่มเอกสารความรู้" className="sm:max-w-2xl">
      <form onSubmit={save} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Input label="หัวข้อ" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="เช่น นโยบายการคืนสินค้า" />
          <Select label="ผู้อ่าน" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
            <option value="public">สาธารณะ (ลูกค้า)</option>
            <option value="internal">ภายใน (หลังร้าน)</option>
          </Select>
        </div>
        <Textarea
          label="เนื้อหา"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          error={errors.content}
          hint={`${formatNumber(content.length)} ตัวอักษร · ระบบจะแบ่งเป็นชิ้นส่วนละประมาณ 600 ตัวอักษรอัตโนมัติ`}
          rows={10}
          placeholder="วางเนื้อหาเอกสารที่นี่…"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button type="submit" loading={saving}>
            เพิ่มเอกสาร
          </Button>
        </div>
      </form>
    </Modal>
  );
}
