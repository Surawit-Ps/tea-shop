import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/shop/auth-form";

export const metadata: Metadata = { title: "สมัครสมาชิก" };

export default function RegisterPage() {
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
