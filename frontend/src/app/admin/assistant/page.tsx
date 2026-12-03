import type { Metadata } from "next";
import { AssistantView } from "@/components/admin/assistant-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "ผู้ช่วย AI" };

export default function AdminAssistantPage() {
  return <AssistantView />;
}
