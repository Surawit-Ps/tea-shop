"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bot, Check, Copy, Database, Info, Play, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { cn, formatNumber } from "@/lib/format";
import type { SQLAnswer } from "@/lib/types";
import { ChatThread, ResultTable } from "@/components/chat/chat-thread";
import { Button } from "@/components/ui/button";
import { Segmented } from "./segmented";

const SUGGESTIONS = [
  "ยอดขาย 30 วันล่าสุดเท่าไร",
  "สินค้าขายดี 5 อันดับแรก",
  "สินค้าไหนใกล้หมดและต้องสั่งจากใคร",
  "ลูกค้าคนไหนซื้อเยอะที่สุด",
];

const SQL_EXAMPLES = ["รายได้แยกตามหมวดหมู่สินค้า", "จำนวนคำสั่งซื้อแต่ละสถานะ", "สินค้าที่สต็อกต่ำกว่า 10 ชิ้น", "ยอดขายรายเดือน"];

type Panel = "chat" | "sql";

export function AssistantView() {
  const [panel, setPanel] = useState<Panel>("chat");
  return (
    <div className="flex flex-col lg:h-[calc(100dvh-5rem)]">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-tea">AI</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-leaf-900 sm:text-[2.1rem]">ผู้ช่วย AI หลังร้าน</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-ink/55">ถามเรื่องยอดขาย สต็อก ลูกค้า หรือนโยบายร้าน ผู้ช่วยจะค้นจากฐานข้อมูลและฐานความรู้ให้</p>
        </div>
        <div className="lg:hidden">
          <Segmented
            id="assistant-panel"
            value={panel}
            onChange={setPanel}
            options={[
              { value: "chat", label: "แชต" },
              { value: "sql", label: "NL2SQL" },
            ]}
          />
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section
          aria-label="แชตกับผู้ช่วย AI"
          className={cn(
            "h-[calc(100dvh-15rem)] min-h-[480px] flex-col overflow-hidden rounded-3xl bg-white/70 shadow-soft ring-1 ring-leaf-900/5 lg:flex lg:h-auto lg:min-h-0",
            panel === "chat" ? "flex" : "hidden",
          )}
        >
          <div className="flex items-center gap-3 border-b border-leaf-900/5 bg-white/70 px-5 py-3.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-leaf-400 to-leaf-700 text-cream-50 shadow-soft">
              <Bot className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
            </span>
            <div>
              <p className="text-sm font-semibold text-leaf-900">น้องใบเตย · ผู้ช่วยผู้จัดการร้าน</p>
              <p className="text-xs text-ink/45">เห็น SQL และแหล่งข้อมูลที่ใช้ตอบ (เฉพาะหลังร้าน)</p>
            </div>
          </div>
          <ChatThread
            send={api.admin.chat}
            showInternals
            greeting="สวัสดีค่ะ ใบเตยพร้อมช่วยดูยอดขาย สต็อก และข้อมูลลูกค้าแล้ว อยากรู้อะไรถามได้เลยค่ะ"
            suggestions={SUGGESTIONS}
            className="min-h-0 flex-1"
          />
        </section>

        <aside className={cn("min-h-0 lg:block", panel === "sql" ? "block" : "hidden")}>
          <Nl2SqlPanel />
        </aside>
      </div>
    </div>
  );
}

function Nl2SqlPanel() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<SQLAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [disabled, setDisabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function run(q: string) {
    const text = q.trim();
    if (!text) return;
    setQuestion(text);
    setBusy(true);
    setError(null);
    try {
      setAnswer(await api.admin.nl2sql(text));
    } catch (e) {
      setAnswer(null);
      if (e instanceof ApiError && e.status === 503) setDisabled(true);
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!answer?.sql) return;
    try {
      await navigator.clipboard.writeText(answer.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col rounded-3xl bg-white/85 shadow-soft ring-1 ring-leaf-900/5">
      <div className="border-b border-leaf-900/5 p-5">
        <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold text-leaf-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-leaf-50 text-leaf-600">
            <Database className="h-4 w-4" />
          </span>
          NL2SQL playground
        </h2>
        <p className="mt-1 text-xs text-ink/50">แปลงคำถามภาษาไทยเป็น SQL (อ่านอย่างเดียว) แล้วรันกับฐานข้อมูลร้าน</p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin">
        <AnimatePresence>
          {disabled && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">ยังไม่ได้ตั้งค่า LLM บนเซิร์ฟเวอร์</p>
                <p className="mt-1 text-amber-800/80">
                  NL2SQL ต้องใช้ LLM จึงยังใช้งานไม่ได้ ตั้งค่า <code className="rounded bg-amber-100 px-1">LLM_API_KEY</code> ที่ backend แล้วลองใหม่ ระหว่างนี้แชตด้านซ้ายยังตอบจากฐานความรู้ได้ตามปกติ
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(question);
          }}
          className="space-y-3"
        >
          <label className="block">
            <span className="sr-only">คำถามสำหรับแปลงเป็น SQL</span>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  run(question);
                }
              }}
              rows={3}
              placeholder="เช่น ลูกค้า 5 อันดับที่ใช้จ่ายมากที่สุด"
              className="w-full resize-none rounded-2xl border border-leaf-900/10 bg-white px-4 py-3 text-[15px] transition placeholder:text-ink/35 focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-200/60"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {SQL_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => run(ex)}
                disabled={busy}
                className="rounded-full border border-leaf-700/15 bg-white px-3 py-1 text-xs text-leaf-800 transition hover:border-leaf-500 hover:bg-leaf-50 disabled:opacity-50"
              >
                {ex}
              </button>
            ))}
          </div>
          <Button type="submit" size="sm" loading={busy} disabled={!question.trim()} className="w-full">
            {!busy && <Play className="h-4 w-4" />} สร้างและรัน SQL
          </Button>
        </form>

        {error && (
          <div role="alert" className="flex gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <AnimatePresence mode="wait">
          {busy ? (
            <motion.div key="busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
              <div className="skeleton h-24 rounded-2xl" />
              <div className="skeleton h-32 rounded-2xl" />
            </motion.div>
          ) : (
            answer && (
              <motion.div key={answer.question} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
                {answer.sql && (
                  <div className="overflow-hidden rounded-2xl bg-leaf-900 shadow-soft">
                    <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-leaf-300">SQL</span>
                      <button onClick={copy} className="flex items-center gap-1 text-[11px] text-leaf-200 transition hover:text-white" aria-label="คัดลอก SQL">
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "คัดลอกแล้ว" : "คัดลอก"}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-leaf-100 scrollbar-thin">
                      <code>{answer.sql}</code>
                    </pre>
                  </div>
                )}
                {answer.error && (
                  <div className="flex gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-100">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {answer.error}
                  </div>
                )}
                {answer.result &&
                  (answer.result.rows.length === 0 ? (
                    <p className="rounded-2xl bg-cream-100/70 py-6 text-center text-sm text-ink/45">คิวรีนี้ไม่มีผลลัพธ์</p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs text-ink/50">
                        ผลลัพธ์ {formatNumber(answer.result.rows.length)} แถว{answer.result.truncated && " (ตัดให้สั้นลง)"}
                      </p>
                      <ResultTable result={answer.result} max={12} />
                    </div>
                  ))}
              </motion.div>
            )
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
