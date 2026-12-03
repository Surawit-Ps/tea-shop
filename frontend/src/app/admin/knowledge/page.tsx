import type { Metadata } from "next";
import { KnowledgeView } from "@/components/admin/knowledge-view";

export const metadata: Metadata = { title: "ฐานความรู้" };

export default function AdminKnowledgePage() {
  return <KnowledgeView />;
}
