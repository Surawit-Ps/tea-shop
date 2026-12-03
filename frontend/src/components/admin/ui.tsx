"use client";

import { animate, motion } from "motion/react";
import { ImageOff, LogOut } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { adminKeyStore } from "@/lib/store";
import { cn } from "@/lib/format";

/** false on the server and during hydration, true once mounted in the browser. */
const noop = () => () => {};
export function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/** Debounces a fast-changing value (search boxes). */
export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-tea">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-semibold tracking-tight text-leaf-900 sm:text-[2.1rem]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[15px] text-ink/55">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-3xl bg-white/85 p-5 shadow-soft ring-1 ring-leaf-900/5 sm:p-6", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ icon, title, action }: { icon?: React.ReactNode; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold text-leaf-900">
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-leaf-50 text-leaf-600">{icon}</span>}
        {title}
      </h2>
      {action}
    </div>
  );
}

/** Error box; offers a fresh login when the admin key was rejected. */
export function AdminError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const unauthorized = message.includes("ข้อมูลเข้าสู่ระบบไม่ถูกต้อง");
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
      <span>{unauthorized ? "รหัสผู้ดูแลไม่ถูกต้องหรือถูกเปลี่ยนแล้ว" : message}</span>
      <div className="flex gap-3">
        {onRetry && !unauthorized && (
          <button onClick={onRetry} className="font-medium underline underline-offset-4">
            ลองใหม่
          </button>
        )}
        {unauthorized && (
          <button onClick={() => adminKeyStore.set(null)} className="inline-flex items-center gap-1 font-medium underline underline-offset-4">
            <LogOut className="h-3.5 w-3.5" /> เข้าสู่ระบบใหม่
          </button>
        )}
      </div>
    </div>
  );
}

/** Product image with a graceful fallback (plain <img>; the backend serves the files). */
export function ProductThumb({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const ok = src && failed !== src;
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-cream-100 to-leaf-50 ring-1 ring-leaf-900/5", className)}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-leaf-300">
          <ImageOff className="h-1/3 w-1/3" />
        </div>
      )}
    </div>
  );
}

const AVATAR_TONES = [
  "from-leaf-300 to-leaf-600",
  "from-amber-300 to-tea",
  "from-sky-300 to-sky-600",
  "from-rose-300 to-rose-500",
  "from-indigo-300 to-indigo-600",
  "from-teal-300 to-teal-600",
];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => Array.from(p)[0])
    .join("")
    .toUpperCase();
}

export function Avatar({ name, seed, className }: { name: string; seed: number; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-semibold text-white shadow-soft",
        AVATAR_TONES[Math.abs(seed) % AVATAR_TONES.length],
        className ?? "h-11 w-11 text-sm",
      )}
    >
      {initials(name)}
    </div>
  );
}

/** Animated number counting up from the previous value (0 at first). */
export function CountUp({ value, format, duration = 1.4 }: { value: number; format: (n: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = format(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, format, duration]);
  return (
    <span ref={ref} className="tabular-nums">
      {format(0)}
    </span>
  );
}

/** Pill on/off switch. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-3 text-sm font-medium text-ink/75"
    >
      <span className={cn("flex h-7 w-12 items-center rounded-full p-1 transition-colors", checked ? "justify-end bg-leaf-600" : "justify-start bg-ink/15")}>
        <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 35 }} className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
      {label}
    </button>
  );
}

/** Search box with icon. */
export function SearchBox({
  value,
  onChange,
  placeholder,
  label,
  icon,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  icon: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35">{icon}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-full border border-leaf-900/10 bg-white/90 pl-11 pr-4 text-[15px] shadow-sm transition placeholder:text-ink/35 focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-200/60"
      />
    </label>
  );
}
