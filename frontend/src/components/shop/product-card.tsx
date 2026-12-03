"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { cart, ui } from "@/lib/store";
import { formatBaht } from "@/lib/format";
import { staggerChild } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

export function ProductCard({ product }: { product: Product }) {
  const toast = useToast();
  const low = product.in_stock && product.stock <= 10;
  return (
    <motion.article variants={staggerChild} layout whileHover="hover" className="group relative">
      <motion.div variants={{ hover: { y: -6 } }} transition={{ type: "spring", stiffness: 300, damping: 22 }} className="relative">
        <Link
          href={`/products/${product.id}`}
          className="relative block aspect-square overflow-hidden rounded-[28px] bg-cream-100 shadow-soft ring-1 ring-leaf-900/5 transition-shadow duration-300 group-hover:shadow-lift"
        >
          <motion.img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            variants={{ hover: { scale: 1.07 } }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full object-cover"
          />
          <div className="absolute left-3 top-3 flex gap-1.5">
            {low && <span className="rounded-full bg-tea/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow">เหลือ {product.stock} ชิ้น</span>}
          </div>
          {!product.in_stock && (
            <div className="absolute inset-0 flex items-center justify-center bg-cream-50/60 backdrop-blur-[2px]">
              <span className="rounded-full bg-ink/80 px-4 py-1.5 text-sm font-medium text-cream-50">สินค้าหมด</span>
            </div>
          )}
        </Link>
        {product.in_stock && (
          <motion.button
            initial={{ opacity: 0, scale: 0.6 }}
            variants={{ hover: { opacity: 1, scale: 1 } }}
            whileTap={{ scale: 0.85 }}
            onClick={() => {
              cart.add(product);
              toast(`เพิ่ม “${product.name}” ลงตะกร้าแล้ว`);
              ui.openCart();
            }}
            className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-leaf-700 text-cream-50 shadow-lift max-md:!scale-100 max-md:!opacity-100"
            aria-label={`เพิ่ม ${product.name} ลงตะกร้า`}
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        )}
      </motion.div>
      <Link href={`/products/${product.id}`} className="mt-4 block px-1">
        <p className="text-xs font-medium text-leaf-600">{product.category_name}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.75rem] font-medium leading-snug text-ink transition-colors group-hover:text-leaf-700">{product.name}</h3>
        <p className="mt-2 font-display text-xl font-semibold text-leaf-900">{formatBaht(product.price)}</p>
      </Link>
    </motion.article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-square rounded-[28px]" />
      <div className="skeleton mt-4 h-3 w-16 rounded-full" />
      <div className="skeleton mt-2 h-4 w-4/5 rounded-full" />
      <div className="skeleton mt-3 h-6 w-20 rounded-full" />
    </div>
  );
}
