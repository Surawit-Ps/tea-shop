"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { useState } from "react";
import { api } from "@/lib/api";
import { sessionStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ErrorNote } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { LeafMark } from "./logo";

const DEMO = { email: "suda@example.com", password: "password123" };

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = mode === "login" ? await api.login(form.email, form.password) : await api.register(form);
      sessionStore.set(res);
      toast(mode === "login" ? `ยินดีต้อนรับกลับมา คุณ${res.customer.name.split(" ")[0]}` : "สมัครสมาชิกสำเร็จ 🎉");
      router.push(next.startsWith("/") ? next : "/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === "login";
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-2 lg:px-8 lg:py-16">
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative hidden overflow-hidden rounded-[40px] bg-gradient-to-br from-leaf-700 to-leaf-900 p-10 text-cream-50 shadow-lift lg:block"
      >
        <motion.div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-leaf-400/25 blur-2xl" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 7, repeat: Infinity }} />
        <LeafMark className="relative h-14 w-14" />
        <h2 className="relative mt-10 font-display text-4xl font-semibold leading-tight">
          {isLogin ? "ยินดีต้อนรับกลับสู่ใบเตย" : "เริ่มต้นการเดินทาง\nสายชาของคุณ"}
        </h2>
        <p className="relative mt-4 max-w-sm text-leaf-100/80">ติดตามคำสั่งซื้อ สะสมแต้ม และให้ผู้ช่วย AI เช็กสถานะออเดอร์ให้คุณได้ทุกเมื่อ</p>
        <div className="relative mt-10 grid grid-cols-3 gap-3">
          {["tea-005", "snk-001", "rtd-004"].map((s, i) => (
            <motion.img
              key={s}
              src={`/static/products/${s}.svg`}
              alt=""
              className="rounded-3xl shadow-lift"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 0.3 + i * 0.15 }, y: { duration: 5, repeat: Infinity, delay: i * 0.8 } }}
            />
          ))}
        </div>
      </motion.div>

      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-md space-y-5 rounded-[36px] bg-white/80 p-8 shadow-soft ring-1 ring-leaf-900/5 sm:p-10"
      >
        <div>
          <h1 className="font-display text-3xl font-semibold text-leaf-900">{isLogin ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</h1>
          <p className="mt-2 text-sm text-ink/55">
            {isLogin ? "ยังไม่มีบัญชี? " : "มีบัญชีอยู่แล้ว? "}
            <Link href={`/${isLogin ? "register" : "login"}${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-leaf-700 underline underline-offset-4">
              {isLogin ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
            </Link>
          </p>
        </div>
        {!isLogin && <Input label="ชื่อ-นามสกุล" value={form.name} onChange={set("name")} required autoComplete="name" />}
        <Input label="อีเมล" type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        {!isLogin && <Input label="เบอร์โทร" value={form.phone} onChange={set("phone")} autoComplete="tel" />}
        <Input
          label="รหัสผ่าน"
          type="password"
          value={form.password}
          onChange={set("password")}
          required
          minLength={isLogin ? undefined : 8}
          hint={isLogin ? undefined : "อย่างน้อย 8 ตัวอักษร"}
          autoComplete={isLogin ? "current-password" : "new-password"}
        />
        {error && <ErrorNote message={error} />}
        <Button type="submit" size="lg" loading={busy} className="w-full">
          {isLogin ? "เข้าสู่ระบบ" : "สร้างบัญชี"}
        </Button>
        {isLogin && (
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, ...DEMO }))}
            className="w-full rounded-2xl border border-dashed border-leaf-700/25 px-4 py-3 text-sm text-leaf-700 transition hover:bg-leaf-50"
          >
            ใช้บัญชีทดลอง ({DEMO.email})
          </button>
        )}
      </motion.form>
    </div>
  );
}
