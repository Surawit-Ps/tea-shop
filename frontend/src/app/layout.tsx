import type { Metadata } from "next";
import { Anuphan, Prompt } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

// Body: Anuphan (Cadson Demak), a clean modern loopless Thai sans with a variable weight axis.
const anuphan = Anuphan({
  variable: "--font-body",
  subsets: ["thai", "latin"],
  weight: "variable",
});

// Headings: Prompt, a geometric loopless Thai sans.
const prompt = Prompt({
  variable: "--font-heading",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "ใบเตย Tea House | ร้านชาใบเตย", template: "%s | ใบเตย Tea House" },
  description: "ชาคุณภาพ อุปกรณ์ชงชา และขนมทานคู่ชา พร้อมผู้ช่วย AI แนะนำสินค้า",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" data-scroll-behavior="smooth" className={`${anuphan.variable} ${prompt.variable} h-full`}>
      <body className="min-h-full">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
