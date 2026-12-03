"use client";

import { useId } from "react";
import { cn } from "@/lib/format";

const base =
  "w-full rounded-2xl border border-leaf-900/10 bg-white/80 px-4 py-3 text-[15px] text-ink placeholder:text-ink/35 " +
  "transition focus:border-leaf-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf-200/60";

type Common = { label?: string; hint?: string; error?: string };

function Wrap({ id, label, hint, error, children }: Common & { id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-ink/75">
          {label}
        </label>
      )}
      {children}
      {error ? <p className="text-xs text-rose-600">{error}</p> : hint && <p className="text-xs text-ink/45">{hint}</p>}
    </div>
  );
}

export function Input({ label, hint, error, className, ...rest }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <input id={id} className={cn(base, className)} {...rest} />
    </Wrap>
  );
}

export function Textarea({ label, hint, error, className, ...rest }: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <textarea id={id} className={cn(base, "min-h-28 resize-y", className)} {...rest} />
    </Wrap>
  );
}

export function Select({ label, hint, error, className, children, ...rest }: Common & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select id={id} className={cn(base, "appearance-none pr-10", className)} {...rest}>
        {children}
      </select>
    </Wrap>
  );
}
