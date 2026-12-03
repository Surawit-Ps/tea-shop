import type { Metadata } from "next";
import { AssistantView } from "@/components/admin/assistant-view";

export const metadata: Metadata = { title: "ผู้ช่วย AI" };

export default function AdminAssistantPage() {
  return <AssistantView />;
}
