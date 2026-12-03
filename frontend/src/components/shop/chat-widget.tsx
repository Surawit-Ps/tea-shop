"use client";

import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { ui, useSession, useUI } from "@/lib/store";
import { ChatThread } from "@/components/chat/chat-thread";

export function ChatWidget() {
  const { chatOpen } = useUI();
  const session = useSession();
  const suggestions = session
    ? ["คำสั่งซื้อล่าสุดของฉันถึงไหนแล้ว", "แนะนำชาสำหรับดื่มก่อนนอน", "ค่าส่งเท่าไหร่ ส่งฟรีไหม", "ชาอะไรเหมาะทำชานม"]
    : ["แนะนำชาสำหรับดื่มก่อนนอน", "ค่าส่งเท่าไหร่ ส่งฟรีไหม", "คืนสินค้าได้ไหม", "มีชาอะไรต่ำกว่า 300 บาทบ้าง"];

  return (
    <>
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 30 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            style={{ transformOrigin: "bottom right" }}
            className="fixed inset-x-3 bottom-24 z-50 flex h-[min(640px,calc(100vh-8rem))] flex-col overflow-hidden rounded-[28px] bg-cream-50 shadow-lift ring-1 ring-leaf-900/10 sm:inset-x-auto sm:right-6 sm:w-[400px]"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-leaf-600 to-leaf-800 px-5 py-4 text-cream-50">
              <motion.div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 6, repeat: Infinity }} />
              <div className="relative flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="font-display text-lg font-semibold leading-tight">ผู้ช่วยใบเตย</p>
                  <p className="flex items-center gap-1.5 text-xs text-leaf-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-leaf-200" /> ตอบจากฐานความรู้และข้อมูลร้านแบบเรียลไทม์
                  </p>
                </div>
                <button onClick={() => ui.toggleChat(false)} className="rounded-full p-1.5 hover:bg-white/15" aria-label="ปิดแชท">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <ChatThread
              key={session?.customer.id ?? "guest"}
              className="flex-1"
              dense
              send={api.chat}
              greeting={
                session
                  ? `สวัสดีค่ะคุณ${session.customer.name.split(" ")[0]} 🍵 อยากให้ช่วยแนะนำชา หรือเช็กคำสั่งซื้อไหมคะ`
                  : "สวัสดีค่ะ 🍵 ยินดีต้อนรับสู่ใบเตย Tea House ถามเรื่องชา ราคา สต็อก หรือนโยบายร้านได้เลยค่ะ"
              }
              suggestions={suggestions}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        onClick={() => ui.toggleChat()}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        initial={{ scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.6 }}
        className="fixed bottom-6 right-6 z-50 flex h-15 w-15 items-center justify-center rounded-full bg-gradient-to-br from-leaf-500 to-leaf-800 text-cream-50 shadow-lift"
        aria-label="เปิดแชทผู้ช่วย"
      >
        {!chatOpen && <span className="absolute inset-0 animate-ping rounded-full bg-leaf-400/40 [animation-duration:2.4s]" />}
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={chatOpen ? "x" : "chat"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
            {chatOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </>
  );
}
