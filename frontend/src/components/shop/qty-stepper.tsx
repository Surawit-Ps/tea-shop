"use client";

import { motion, AnimatePresence } from "motion/react";
import { Minus, Plus } from "lucide-react";

export function QtyStepper({ value, onChange, max, size = "md" }: { value: number; onChange: (n: number) => void; max: number; size?: "sm" | "md" }) {
  const h = size === "sm" ? "h-8" : "h-11";
  const w = size === "sm" ? "w-8" : "w-11";
  return (
    <div className={`inline-flex items-center rounded-full bg-white ring-1 ring-leaf-900/10 ${h}`}>
      <button onClick={() => onChange(value - 1)} className={`flex ${h} ${w} items-center justify-center rounded-full text-leaf-800 transition hover:bg-leaf-50`} aria-label="ลดจำนวน">
        <Minus className="h-4 w-4" />
      </button>
      <span className="relative w-8 overflow-hidden text-center text-sm font-semibold tabular-nums">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={value} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="block">
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <button
        onClick={() => onChange(Math.min(value + 1, max))}
        disabled={value >= max}
        className={`flex ${h} ${w} items-center justify-center rounded-full text-leaf-800 transition hover:bg-leaf-50 disabled:opacity-30`}
        aria-label="เพิ่มจำนวน"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
