"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/format";

/** Small segmented control with a sliding pill (layoutId per group). */
export function Segmented<T extends string>({
  id,
  value,
  onChange,
  options,
}: {
  id: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
}) {
  return (
    <div className="inline-flex rounded-full bg-cream-200/70 p-1 ring-1 ring-leaf-900/5" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors", value === o.value ? "text-leaf-900" : "text-ink/50 hover:text-ink/80")}
        >
          {value === o.value && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
