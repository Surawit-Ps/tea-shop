"use client";

import { motion } from "motion/react";
import { CalendarDays, Mail, Phone, Search, ShoppingBag, Users, Wallet } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { formatBaht, formatDate, formatNumber } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { EmptyState, Skeleton, StatusBadge, staggerChild, staggerParent } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { AdminError, Avatar, PageHeader, SearchBox } from "./ui";

export function CustomersView() {
  const customers = useApi(() => api.admin.customers(), []);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  useLayoutEffect(() => () => setSelected(null), []);

  const term = q.trim().toLowerCase();
  const all = customers.data?.data ?? [];
  const list = term
    ? all.filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term)))
    : all;

  return (
    <div>
      <PageHeader
        eyebrow="ความสัมพันธ์ลูกค้า"
        title="ลูกค้า"
        description={customers.data ? `ลูกค้าที่สมัครสมาชิกทั้งหมด ${formatNumber(all.length)} คน คลิกเพื่อดูประวัติการสั่งซื้อ` : "ลูกค้าที่สมัครสมาชิกกับร้าน"}
        actions={<SearchBox value={q} onChange={setQ} label="ค้นหาลูกค้า" placeholder="ชื่อ อีเมล หรือเบอร์โทร…" icon={<Search className="h-4 w-4" />} className="w-full sm:w-72" />}
      />

      {customers.error && !customers.data ? (
        <AdminError message={customers.error} onRetry={customers.reload} />
      ) : !customers.data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-3xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={<Users className="h-7 w-7" />} title={term ? "ไม่พบลูกค้าที่ค้นหา" : "ยังไม่มีลูกค้า"}>
          {term ? "ลองค้นหาด้วยคำอื่น" : "เมื่อมีลูกค้าสมัครสมาชิก รายชื่อจะแสดงที่นี่"}
        </EmptyState>
      ) : (
        <motion.ul key={term} variants={staggerParent} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <motion.li key={c.id} variants={staggerChild}>
              <motion.button
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                onClick={() => setSelected(c)}
                className="group flex h-full w-full flex-col gap-4 rounded-3xl bg-white/85 p-5 text-left shadow-soft ring-1 ring-leaf-900/5 transition-shadow hover:shadow-lift focus-visible:outline-2 focus-visible:outline-leaf-500"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={c.name} seed={c.id} className="h-12 w-12 text-base" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink/90">{c.name}</p>
                    <p className="text-xs text-ink/45">ลูกค้า #{c.id}</p>
                  </div>
                </div>
                <div className="space-y-1.5 text-sm text-ink/60">
                  <p className="flex items-center gap-2 truncate">
                    <Mail className="h-4 w-4 shrink-0 text-leaf-500" /> <span className="truncate">{c.email}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-leaf-500" /> {c.phone || "–"}
                  </p>
                  <p className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 shrink-0 text-leaf-500" /> สมัครเมื่อ {formatDate(c.created_at)}
                  </p>
                </div>
              </motion.button>
            </motion.li>
          ))}
        </motion.ul>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="ข้อมูลลูกค้า" className="sm:max-w-2xl">
        {selected && <CustomerDetail key={selected.id} c={selected} />}
      </Modal>
    </div>
  );
}

function CustomerDetail({ c }: { c: Customer }) {
  const orders = useApi(() => api.admin.orders({ customer_id: c.id }), [c.id]);
  const list = orders.data?.data ?? [];
  const valid = list.filter((o) => o.status !== "cancelled");
  const spent = valid.reduce((n, o) => n + o.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar name={c.name} seed={c.id} className="h-16 w-16 text-xl" />
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold text-leaf-900">{c.name}</p>
          <p className="truncate text-sm text-ink/55">
            {c.email} · {c.phone || "–"}
          </p>
          <p className="text-xs text-ink/40">สมาชิกตั้งแต่ {formatDate(c.created_at)}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Wallet, label: "ยอดซื้อรวม", value: orders.data ? formatBaht(spent) : "…" },
          { icon: ShoppingBag, label: "คำสั่งซื้อ", value: orders.data ? formatNumber(list.length) : "…" },
          { icon: ShoppingBag, label: "เฉลี่ย/ครั้ง", value: orders.data ? formatBaht(valid.length ? spent / valid.length : 0) : "…" },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className={i === 0 ? "rounded-2xl bg-gradient-to-br from-leaf-600 to-leaf-800 p-3.5 text-cream-50" : "rounded-2xl bg-cream-100 p-3.5"}
          >
            <p className={i === 0 ? "text-xs text-leaf-100" : "text-xs text-ink/50"}>{s.label}</p>
            <p className={i === 0 ? "mt-1 font-display text-lg font-semibold" : "mt-1 font-display text-lg font-semibold text-leaf-900"}>{s.value}</p>
          </motion.div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink/70">ประวัติการสั่งซื้อ</h3>
        {orders.error ? (
          <AdminError message={orders.error} onRetry={orders.reload} />
        ) : !orders.data ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <p className="rounded-2xl bg-cream-100/70 py-8 text-center text-sm text-ink/45">ลูกค้ารายนี้ยังไม่เคยสั่งซื้อ</p>
        ) : (
          <motion.ul variants={staggerParent} initial="hidden" animate="show" className="max-h-80 divide-y divide-leaf-900/5 overflow-y-auto rounded-2xl ring-1 ring-leaf-900/10 scrollbar-thin">
            {list.map((o) => (
              <motion.li key={o.id} variants={staggerChild} className="flex items-center gap-3 bg-white/60 px-4 py-3">
                <span className="w-12 font-semibold text-leaf-900">#{o.id}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink/75">{(o.items ?? []).map((i) => i.product_name).join(", ") || "–"}</p>
                  <p className="text-xs text-ink/45">{formatDate(o.created_at, true)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums text-leaf-900">{formatBaht(o.total)}</span>
                  <StatusBadge status={o.status} />
                </div>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
}
