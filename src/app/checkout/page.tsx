import type { Metadata } from "next";
import { validOrderDate } from "@/lib/kitchen-schedule";
import { CheckoutFlow } from "./checkout-flow";

export const metadata: Metadata = {
  title: "Checkout",
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { vendor, date } = await searchParams;
  return <CheckoutFlow vendorId={typeof vendor === "string" ? vendor : ""} initialDate={typeof date === "string" && validOrderDate(date) ? date : ""} />;
}
