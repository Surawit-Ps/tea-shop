"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, BookOpen, ChevronDown, Database, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatResponse, QueryResult } from "@/lib/types";
import { cn } from "@/lib/format";
import { Markdown } from "./markdown";

type Msg =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "bot"; res: ChatResponse }
  | { id: number; role: "error"; text: string };

const ROUTE_LABEL = { rag: "ฐานความรู้", sql: "ฐานข้อมูล", both: "ฐานความรู้ + ฐานข้อมูล", none: "สนทนา" } as const;

/**
 * Conversation UI shared by the storefront widget and the back-office assistant.
 * `showInternals` reveals the generated SQL (admin only).
 */
export function ChatThread({
  send,
  greeting,
  suggestions,
  showInternals = false,
  className,
  dense = false,
}: {
  send: (message: string, sessionId?: string) => Promise<ChatResponse>;
  greeting: string;
  suggestions: string[];
  showInternals?: boolean;
  className?: string;
  dense?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState<string>();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function submit(text: string) {
    const msg = text.trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { id: Date.now(), role: "user", text: msg }]);
    setBusy(true);
    try {
      const res = await send(msg, sessionId);
      setSessionId(res.session_id);
      setMessages((m) => [...m, { id: Date.now() + 1, role: "bot", res }]);
    } catch (e) {
      setMessages((m) => [...m, { id: Date.now() + 1, role: "error", text: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div ref={scroller} className={cn("flex-1 space-y-4 overflow-y-auto scrollbar-thin", dense ? "p-4" : "p-6")}>
        <BotBubble>
          <p>{greeting}</p>
        </BotBubble>
        {messages.length === 0 && (
          <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: 0.2 } } }} className="flex flex-wrap gap-2 pl-10">
            {suggestions.map((s) => (
              <motion.button
                key={s}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                whileHover={{ y: -2 }}
                onClick={() => submit(s)}
                className="rounded-full border border-leaf-700/15 bg-white px-3.5 py-1.5 text-left text-[13px] text-leaf-800 shadow-sm transition-colors hover:border-leaf-500 hover:bg-leaf-50"
              >
                {s}
              </motion.button>
            ))}
          </motion.div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m) =>
            m.role === "user" ? (
              <motion.div key={m.id} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="flex justify-end">
                <div className="max-w-[85%] rounded-3xl rounded-br-md bg-leaf-700 px-4 py-2.5 text-[15px] text-cream-50 shadow-soft">{m.text}</div>
              </motion.div>
            ) : m.role === "error" ? (
              <BotBubble key={m.id} tone="error">
                <p>{m.text}</p>
              </BotBubble>
            ) : (
              <BotBubble key={m.id}>
                <Markdown text={m.res.answer} />
                <Evidence res={m.res} showInternals={showInternals} />
              </BotBubble>
            ),
          )}
        </AnimatePresence>
        {busy && <Typing />}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className={cn("border-t border-leaf-900/5 bg-white/60", dense ? "p-3" : "p-4")}
      >
        <div className="flex items-end gap-2 rounded-3xl bg-white p-1.5 pl-4 shadow-soft ring-1 ring-leaf-900/10 focus-within:ring-2 focus-within:ring-leaf-400">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(input);
              }
            }}
            rows={1}
            placeholder="พิมพ์คำถาม..."
            className="max-h-32 flex-1 resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-ink/35"
          />
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="submit"
            disabled={!input.trim() || busy}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf-700 text-cream-50 transition disabled:bg-leaf-200"
            aria-label="ส่ง"
          >
            <ArrowUp className="h-5 w-5" />
          </motion.button>
        </div>
      </form>
    </div>
  );
}

function BotBubble({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }} className="flex items-start gap-2.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-leaf-400 to-leaf-700 text-cream-50 shadow-soft">
        <Sparkles className="h-4 w-4" />
      </div>
      <div
        className={cn(
          "min-w-0 max-w-[88%] rounded-3xl rounded-tl-md px-4 py-2.5 text-[15px] shadow-sm ring-1",
          tone === "error" ? "bg-rose-50 text-rose-700 ring-rose-100" : "bg-white text-ink ring-leaf-900/5",
        )}
      >
        {children}
      </div>
    </motion.div>
  );
}

function Typing() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-leaf-400 to-leaf-700 text-cream-50">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="flex gap-1 rounded-3xl rounded-tl-md bg-white px-4 py-3.5 ring-1 ring-leaf-900/5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-2 w-2 rounded-full bg-leaf-400"
            animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </motion.div>
  );
}

function Evidence({ res, showInternals }: { res: ChatResponse; showInternals: boolean }) {
  const [open, setOpen] = useState(false);
  const rows = res.sql?.result?.rows ?? [];
  const sources = res.sources ?? [];
  const hasDetails = sources.length > 0 || rows.length > 0 || (showInternals && res.sql?.sql);
  if (!hasDetails && res.route === "none") return null;
  return (
    <div className="mt-2 border-t border-leaf-900/5 pt-2">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 text-xs text-ink/50 transition hover:text-leaf-700" disabled={!hasDetails}>
        {res.route === "sql" ? <Database className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
        ตอบจาก{ROUTE_LABEL[res.route]}
        {hasDetails && <ChevronDown className={cn("h-3.5 w-3.5 transition", open && "rotate-180")} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-2 pt-2 text-xs">
              {showInternals && res.sql?.sql && (
                <pre className="overflow-x-auto rounded-xl bg-leaf-900 p-3 font-mono text-[11px] leading-relaxed text-leaf-100 scrollbar-thin">{res.sql.sql}</pre>
              )}
              {res.sql?.error && showInternals && <p className="text-rose-600">{res.sql.error}</p>}
              {rows.length > 0 && res.sql?.result && <ResultTable result={res.sql.result} />}
              {sources.map((s, i) => (
                <div key={i} className="rounded-xl bg-cream-100 p-2.5">
                  <div className="mb-1 flex items-center justify-between gap-2 font-medium text-leaf-800">
                    <span className="truncate">{s.title}</span>
                    <span className="shrink-0 text-ink/40">{Math.round(s.score * 100)}%</span>
                  </div>
                  <p className="line-clamp-3 text-ink/60">{s.content}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ResultTable({ result, max = 8 }: { result: QueryResult; max?: number }) {
  const [all, setAll] = useState(false);
  const rows = all ? result.rows : result.rows.slice(0, max);
  const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString("th-TH", { maximumFractionDigits: 2 }) : String(v ?? "–"));
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-leaf-900/10">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left text-[11px]">
          <thead className="bg-leaf-50 text-leaf-800">
            <tr>{result.columns.map((c) => <th key={c} className="whitespace-nowrap px-2.5 py-1.5 font-semibold">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-leaf-900/5">
                {result.columns.map((c) => <td key={c} className="max-w-48 truncate whitespace-nowrap px-2.5 py-1">{fmt(r[c])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.rows.length > max && (
        <button onClick={() => setAll((a) => !a)} className="w-full bg-leaf-50/50 py-1 text-[11px] text-leaf-700 hover:bg-leaf-50">
          {all ? "ย่อ" : `ดูทั้งหมด ${result.rows.length} แถว`}
        </button>
      )}
    </div>
  );
}
