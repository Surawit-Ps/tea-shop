import Link from "next/link";

export function LeafMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="lm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#95bf76" />
          <stop offset="1" stopColor="#345624" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#lm)" />
      <path d="M20 8c7 4 7 20 0 24c-7-4-7-20 0-24z" fill="#fdfbf6" opacity=".95" />
      <path d="M20 11v19M20 17l4-3M20 23l-4-3" stroke="#568a3a" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <LeafMark className="h-9 w-9 transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-105" />
      <span className="leading-none">
        <span className="block font-display text-lg font-semibold text-leaf-900">ใบเตย</span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.25em] text-leaf-600">Tea House</span>
      </span>
    </Link>
  );
}
