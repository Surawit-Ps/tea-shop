import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/shop/auth-form";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
