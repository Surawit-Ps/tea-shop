import type { Metadata } from "next";
import { KnowledgeView } from "@/components/admin/knowledge-view";

// Rendered only after the admin key check in AdminShell (see admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "ฐานความรู้" };

export default function AdminKnowledgePage() {
  return <KnowledgeView />;
}
