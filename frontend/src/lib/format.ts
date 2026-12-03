import type { OrderStatus } from "./types";

const baht = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 });
export const formatBaht = (n: number) => baht.format(n);

const num = new Intl.NumberFormat("th-TH");
export const formatNumber = (n: number) => num.format(n);

export const formatDate = (iso: string, withTime = false) =>
  new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(iso));

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "รอชำระเงิน",
  paid: "ชำระแล้ว",
  shipped: "กำลังจัดส่ง",
  completed: "สำเร็จ",
  cancelled: "ยกเลิก",
};

export const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200",
  paid: "bg-sky-100 text-sky-800 ring-sky-200",
  shipped: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  completed: "bg-leaf-100 text-leaf-800 ring-leaf-200",
  cancelled: "bg-rose-100 text-rose-700 ring-rose-200",
};

/** Allowed next statuses, mirroring domain.OrderStatus.CanTransitionTo. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
};

export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");
