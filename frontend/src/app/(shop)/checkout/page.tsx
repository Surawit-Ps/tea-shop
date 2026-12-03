import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";

export const metadata: Metadata = { title: "ชำระเงิน" };

export default function CheckoutPage() {
  return <Checkout />;
}
