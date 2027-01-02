import type { Metadata } from "next";
import { CustomerPage } from "@/components/customer-page";
import { KitchenChat } from "@/components/kitchen-chat";
import { requireCustomer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages" };
export default async function CustomerMessages({ searchParams }: { searchParams: Promise<{ thread?: string; vendor?: string }> }) {
  await requireCustomer();
  const { thread, vendor } = await searchParams;
  const id = typeof thread === "string" ? thread : "";
  const kitchen = typeof vendor === "string" ? vendor : "";
  return <CustomerPage title="Messages" back={{ href: "/account", label: "Account" }}><KitchenChat key={id || kitchen} base="/account/messages" thread={id} vendor={kitchen} /></CustomerPage>;
}
