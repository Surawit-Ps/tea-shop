"use client";

import { motion } from "motion/react";
import { ArrowLeft, KeyRound, Leaf, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { adminKeyStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

/**
 * Asks for the back-office key. The key is stored, then verified with the dashboard
 * endpoint; `onVerifying` keeps this screen visible until the check finishes.
 */
export function LoginScreen({ onVerifying }: { onVerifying: (v: boolean) => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const k = key.trim();
    if (!k) return setError("กรุณากรอกรหัสผู้ดูแล");
    setBusy(true);
    setError(null);
    onVerifying(true);
    adminKeyStore.set(k);
    try {
      await api.admin.dashboard();
    } catch (err) {
      adminKeyStore.set(null);
      const status = (err as { status?: number }).status;
      setError(status === 401 ? "รหัสผู้ดูแลไม่ถูกต้อง ลองอีกครั้ง" : (err as Error).message);
    } finally {
      setBusy(false);
      onVerifying(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-paper px-4 py-12">
      {/* drifting leaves */}
      {[
        "left-[8%] top-[14%] h-24 w-24",
        "right-[10%] top-[22%] h-16 w-16 [animation-delay:-2s]",
        "left-[18%] bottom-[12%] h-14 w-14 [animation-delay:-4s]",
        "right-[16%] bottom-[16%] h-28 w-28 [animation-delay:-1s]",
      ].map((c) => (
        <Leaf key={c} aria-hidden className={`pointer-events-none absolute animate-float text-leaf-300/40 ${c}`} strokeWidth={1.2} />
      ))}

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative w-full max-w-md rounded-[2rem] p-8 shadow-lift ring-1 ring-leaf-900/5 sm:p-10"
      >
        <motion.div
          initial={{ rotate: -20, scale: 0.6, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.15 }}
          className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-leaf-500 to-leaf-800 text-cream-50 shadow-soft"
        >
          <Leaf className="h-8 w-8" />
        </motion.div>
        <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-tea">ใบเตย Back Office</p>
        <h1 className="mt-2 text-center font-display text-3xl font-semibold text-leaf-900">ยินดีต้อนรับกลับ</h1>
        <p className="mt-2 text-center text-[15px] text-ink/55">กรอกรหัสผู้ดูแลร้านเพื่อจัดการสินค้า คำสั่งซื้อ และผู้ช่วย AI</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink/75">รหัสผู้ดูแล (Admin key)</span>
            <motion.div
              animate={error ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
              transition={{ duration: 0.4 }}
              className="relative"
            >
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/35" />
              <input
                type="password"
                autoFocus
                autoComplete="current-password"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="••••••••••"
                aria-invalid={!!error}
                className="h-13 w-full rounded-2xl border border-leaf-900/10 bg-white/90 pl-12 pr-4 text-[15px] transition focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-200/60 aria-invalid:border-rose-300"
              />
            </motion.div>
          </label>
          {error && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-100">
              {error}
            </motion.p>
          )}
          <Button type="submit" size="lg" loading={busy} className="w-full">
            <ShieldCheck className="h-5 w-5" /> เข้าสู่ระบบหลังร้าน
          </Button>
        </form>

        <Link href="/" className="mt-6 flex items-center justify-center gap-1.5 text-sm text-ink/50 transition hover:text-leaf-700">
          <ArrowLeft className="h-4 w-4" /> กลับไปหน้าร้าน
        </Link>
      </motion.div>
    </div>
  );
}
