"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Coffee, Gift, Leaf, MessageCircle, Cookie, Package, RotateCcw, ShieldCheck, Sparkles, Truck, Wine } from "lucide-react";
import { useRef } from "react";
import { api } from "@/lib/api";
import { ui } from "@/lib/store";
import { useApi } from "@/lib/use-api";
import { Reveal, staggerChild, staggerParent } from "@/components/ui/misc";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const ease = [0.22, 1, 0.36, 1] as const;

export function Home() {
  return (
    <>
      <Hero />
      <Perks />
      <Categories />
      <BestSellers />
      <Story />
      <AiPromo />
    </>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y1 = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const y2 = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const y3 = useTransform(scrollYProgress, [0, 1], [0, -180]);
  const words = ["ชาดี", "ๆ", "สำหรับ", "ทุกช่วงเวลา", "ของคุณ"];

  return (
    <section ref={ref} className="relative overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:pb-28 lg:pt-16">
        <div className="relative z-10">
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-sm font-medium text-leaf-700 shadow-sm ring-1 ring-leaf-900/5"
          >
            <Sparkles className="h-4 w-4 text-tea" /> ใหม่! ผู้ช่วย AI ช่วยเลือกชาให้คุณ
          </motion.span>
          <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.15] text-leaf-900 sm:text-6xl lg:text-7xl">
            {words.map((w, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 40, rotate: 3 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.08, ease }}
                className={`mr-3 inline-block ${w === "ทุกช่วงเวลา" ? "bg-gradient-to-r from-leaf-500 via-leaf-600 to-tea bg-clip-text text-transparent" : ""}`}
              >
                {w}
              </motion.span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.55, ease }}
            className="mt-6 max-w-lg text-lg leading-relaxed text-ink/65"
          >
            ใบชาคัดพิเศษจากดอยแม่สลอง อุจิ และดาร์จีลิ่ง พร้อมอุปกรณ์ชงชาและขนมทานคู่ชา คัดสรรโดยคนรักชา เพื่อคนรักชา
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.7, ease }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Link
              href="/products"
              className="group inline-flex h-13 items-center gap-2 rounded-full bg-leaf-700 px-7 font-medium text-cream-50 shadow-lift transition hover:bg-leaf-800"
            >
              เลือกซื้อชา
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <button
              onClick={() => ui.toggleChat(true)}
              className="inline-flex h-13 items-center gap-2 rounded-full bg-white px-6 font-medium text-leaf-800 shadow-soft ring-1 ring-leaf-900/5 transition hover:bg-leaf-50"
            >
              <MessageCircle className="h-4 w-4" /> ถามผู้ช่วย AI
            </button>
          </motion.div>
          <motion.dl
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.1, delayChildren: 0.9 } } }}
            className="mt-12 grid max-w-md grid-cols-3 gap-6"
          >
            {[
              ["30+", "ชาและอุปกรณ์"],
              ["4.9★", "รีวิวจากลูกค้า"],
              ["1–2 วัน", "ส่งถึง กทม."],
            ].map(([v, l]) => (
              <motion.div key={l} variants={staggerChild}>
                <dt className="font-display text-2xl font-semibold text-leaf-800">{v}</dt>
                <dd className="mt-1 text-sm text-ink/55">{l}</dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[560px]">
          <motion.div
            className="absolute inset-[8%] rounded-full bg-gradient-to-br from-leaf-200 via-leaf-100 to-cream-200"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.1, ease }}
          />
          <motion.div
            className="absolute inset-[3%] rounded-full border border-dashed border-leaf-400/40"
            animate={{ rotate: 360 }}
            transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
          />
          <HeroCard style={{ y: y2 }} src="/static/products/tea-001.svg" className="left-[22%] top-[14%] w-[56%] rotate-[-4deg]" delay={0.3} float={0} />
          <HeroCard style={{ y: y1 }} src="/static/products/tea-002.svg" className="left-0 top-[52%] w-[36%] rotate-[-10deg]" delay={0.5} float={1.2} />
          <HeroCard style={{ y: y3 }} src="/static/products/eqp-001.svg" className="right-0 top-[44%] w-[38%] rotate-[8deg]" delay={0.7} float={2.1} />
          {[
            ["left-[8%] top-[10%]", 0],
            ["right-[10%] top-[6%]", 1.5],
            ["right-[4%] bottom-[8%]", 3],
          ].map(([pos, d], i) => (
            <motion.div
              key={i}
              className={`absolute ${pos} text-leaf-500`}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 0.8, scale: 1, y: [0, -16, 0], rotate: [0, 15, 0] }}
              transition={{ opacity: { delay: 1 }, scale: { delay: 1 }, y: { duration: 6, repeat: Infinity, delay: d as number }, rotate: { duration: 6, repeat: Infinity, delay: d as number } }}
            >
              <Leaf className="h-8 w-8" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HeroCard({ src, className, delay, float, style }: { src: string; className: string; delay: number; float: number; style: object }) {
  return (
    <motion.div style={style} className={`absolute ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 60, scale: 0.85 }}
        animate={{ opacity: 1, y: [0, -12, 0], scale: 1 }}
        transition={{ opacity: { duration: 0.8, delay }, scale: { duration: 0.8, delay, ease }, y: { duration: 6, repeat: Infinity, delay: delay + float, ease: "easeInOut" } }}
        whileHover={{ scale: 1.04, rotate: 0 }}
        className="overflow-hidden rounded-[32px] bg-white p-2 shadow-lift ring-1 ring-leaf-900/5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="w-full rounded-[26px]" />
      </motion.div>
    </motion.div>
  );
}

function Perks() {
  const perks = [
    { icon: Truck, title: "ส่งฟรีเมื่อครบ 800.-", text: "ส่งทั่วไทย ภายใน 1–4 วันทำการ" },
    { icon: RotateCcw, title: "คืนสินค้าได้ใน 7 วัน", text: "ใบชาที่ยังไม่เปิดซีล" },
    { icon: ShieldCheck, title: "ห่อกันกระแทก 3 ชั้น", text: "อุปกรณ์แตกระหว่างส่ง เปลี่ยนใหม่ฟรี" },
    { icon: Sparkles, title: "ผู้ช่วย AI 24 ชม.", text: "แนะนำชาและเช็กออเดอร์ได้ทันที" },
  ];
  return (
    <section className="mx-auto max-w-7xl px-5 lg:px-8">
      <motion.div
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerParent}
        className="grid gap-4 rounded-[32px] bg-white/70 p-4 shadow-soft ring-1 ring-leaf-900/5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {perks.map((p) => (
          <motion.div key={p.title} variants={staggerChild} className="flex items-center gap-4 rounded-3xl p-4 transition hover:bg-leaf-50/70">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf-100 text-leaf-700">
              <p.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="font-semibold text-leaf-900">{p.title}</p>
              <p className="text-sm text-ink/55">{p.text}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

const CATEGORY_STYLE: Record<string, { icon: typeof Leaf; tone: string }> = {
  ชาใบ: { icon: Leaf, tone: "from-leaf-100 to-leaf-200 text-leaf-800" },
  ชาพร้อมดื่ม: { icon: Wine, tone: "from-amber-50 to-amber-100 text-amber-800" },
  อุปกรณ์ชงชา: { icon: Coffee, tone: "from-orange-50 to-orange-100 text-orange-800" },
  ขนมทานคู่ชา: { icon: Cookie, tone: "from-rose-50 to-rose-100 text-rose-800" },
  ชุดของขวัญ: { icon: Gift, tone: "from-violet-50 to-violet-100 text-violet-800" },
};

function SectionHead({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return (
    <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-tea">{eyebrow}</p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-leaf-900 sm:text-4xl">{title}</h2>
      </div>
      {action}
    </Reveal>
  );
}

function Categories() {
  const { data } = useApi(() => api.categories(), []);
  const cats = data?.data ?? [];
  return (
    <section className="mx-auto mt-24 max-w-7xl px-5 lg:px-8">
      <SectionHead eyebrow="Categories" title="เลือกตามหมวดหมู่" />
      <motion.div
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        variants={staggerParent}
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
      >
        {(cats.length ? cats : Array.from({ length: 5 }, (_, i) => ({ id: -i, name: "", description: "" }))).map((c) => {
          const style = CATEGORY_STYLE[c.name] ?? { icon: Package, tone: "from-cream-100 to-cream-200 text-leaf-800" };
          const Icon = style.icon;
          return c.id <= 0 ? (
            <div key={c.id} className="skeleton h-40 rounded-[28px]" />
          ) : (
            <motion.div key={c.id} variants={staggerChild} whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
              <Link
                href={`/products?category=${c.id}`}
                className={`group flex h-40 flex-col justify-between rounded-[28px] bg-gradient-to-br p-5 shadow-soft ring-1 ring-leaf-900/5 ${style.tone}`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/70 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-display text-lg font-semibold">{c.name}</p>
                  <p className="flex items-center gap-1 text-xs opacity-70">
                    ดูสินค้า <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </p>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </motion.div>
    </section>
  );
}

function BestSellers() {
  const { data, loading } = useApi(() => api.products({ limit: 8 }), []);
  return (
    <section className="mx-auto mt-24 max-w-7xl px-5 lg:px-8">
      <SectionHead
        eyebrow="Our picks"
        title="ชาและของน่าลองประจำสัปดาห์"
        action={
          <Link href="/products" className="group inline-flex items-center gap-2 text-sm font-medium text-leaf-700">
            ดูทั้งหมด <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />
      <motion.div
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        variants={staggerParent}
        className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4"
      >
        {loading && !data ? Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />) : data?.data.map((p) => <ProductCard key={p.id} product={p} />)}
      </motion.div>
    </section>
  );
}

function Story() {
  const steps = [
    { n: "01", title: "คัดใบชาจากไร่", text: "เลือกยอดอ่อนจากไร่ที่เราไปเยือนด้วยตัวเอง ทั้งดอยแม่สลองและอุจิ" },
    { n: "02", title: "บ่มและอบอย่างพิถีพิถัน", text: "ควบคุมความชื้นและอุณหภูมิ เพื่อกลิ่นหอมที่คงอยู่นาน" },
    { n: "03", title: "ส่งตรงถึงถ้วยของคุณ", text: "แพ็กสุญญากาศกันแสง พร้อมวิธีชงที่เหมาะกับชาแต่ละชนิด" },
  ];
  return (
    <section className="mx-auto mt-28 max-w-7xl px-5 lg:px-8">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <div className="relative overflow-hidden rounded-[36px] shadow-lift">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/static/products/tea-007.svg" alt="" className="w-full" />
            <div className="absolute inset-x-6 bottom-6 rounded-3xl glass p-5">
              <p className="font-display text-lg text-leaf-900">“ชาที่ดี เริ่มจากใบชาที่ได้รับการดูแลอย่างดี”</p>
              <p className="mt-1 text-sm text-ink/55">— ทีมใบเตย Tea House</p>
            </div>
          </div>
        </Reveal>
        <div>
          <SectionHead eyebrow="From leaf to cup" title="จากไร่ชา สู่ถ้วยของคุณ" />
          <div className="space-y-4">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.12}>
                <div className="group flex gap-5 rounded-3xl p-5 transition hover:bg-white/70 hover:shadow-soft">
                  <span className="font-display text-3xl font-semibold text-leaf-300 transition group-hover:text-tea">{s.n}</span>
                  <div>
                    <p className="text-lg font-semibold text-leaf-900">{s.title}</p>
                    <p className="mt-1 text-ink/60">{s.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function AiPromo() {
  const bubbles = [
    { me: true, text: "อยากได้ชาที่ดื่มก่อนนอนได้ ไม่มีคาเฟอีน" },
    { me: false, text: "แนะนำ “ชาดอกคาโมมายล์ 50g” ราคา 220 บาทค่ะ ไม่มีคาเฟอีน ช่วยผ่อนคลาย 🌼 ตอนนี้มีสต็อก 35 ชิ้น" },
    { me: true, text: "ออเดอร์ล่าสุดของฉันส่งหรือยัง" },
    { me: false, text: "คำสั่งซื้อ #41 สถานะ “กำลังจัดส่ง” คาดว่าถึงภายใน 1–2 วันค่ะ 🚚" },
  ];
  return (
    <section className="mx-auto mt-28 max-w-7xl px-5 lg:px-8">
      <div className="relative overflow-hidden rounded-[40px] bg-gradient-to-br from-leaf-800 via-leaf-700 to-leaf-900 px-6 py-14 text-cream-50 shadow-lift sm:px-12 lg:py-20">
        <motion.div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-leaf-400/20 blur-3xl" animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 8, repeat: Infinity }} />
        <motion.div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-tea/20 blur-3xl" animate={{ scale: [1.1, 0.9, 1.1] }} transition={{ duration: 9, repeat: Infinity }} />
        <div className="relative grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm">
              <Sparkles className="h-4 w-4 text-tea" /> RAG + NL2SQL
            </span>
            <h2 className="mt-5 font-display text-4xl font-semibold leading-tight sm:text-5xl">ผู้ช่วยที่รู้จักร้านเรา ดีพอ ๆ กับพนักงาน</h2>
            <p className="mt-5 max-w-md text-lg text-leaf-100/80">
              ถามได้ทั้งเรื่องชา วิธีชง นโยบายร้าน ไปจนถึงราคา สต็อก และสถานะคำสั่งซื้อของคุณแบบเรียลไทม์
            </p>
            <button
              onClick={() => ui.toggleChat(true)}
              className="mt-8 inline-flex h-13 items-center gap-2 rounded-full bg-cream-50 px-7 font-medium text-leaf-800 shadow-lift transition hover:bg-white"
            >
              <MessageCircle className="h-5 w-5" /> เริ่มคุยเลย
            </button>
          </Reveal>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true, margin: "-100px" }} variants={{ show: { transition: { staggerChildren: 0.5 } } }} className="space-y-3">
            {bubbles.map((b, i) => (
              <motion.div
                key={i}
                variants={{ hidden: { opacity: 0, y: 20, scale: 0.9 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 22 } } }}
                className={`flex ${b.me ? "justify-end" : "justify-start"}`}
              >
                <div className={`max-w-[85%] rounded-3xl px-5 py-3 text-[15px] ${b.me ? "rounded-br-md bg-cream-50 text-leaf-900" : "rounded-tl-md bg-white/10 text-cream-50 ring-1 ring-white/15 backdrop-blur"}`}>
                  {b.text}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
