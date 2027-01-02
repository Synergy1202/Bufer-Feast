import type { Metadata } from "next";
import { VendorPage } from "../vendor-page";
import { KitchenChat } from "@/components/kitchen-chat";
import { requireVendor } from "@/lib/server/auth";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages" };
export default async function VendorMessages({ searchParams }: { searchParams: Promise<{ thread?: string }> }) {
  await requireVendor();
  const { thread } = await searchParams;
  const id = typeof thread === "string" ? thread : "";
  return <VendorPage title="Customer messages"><KitchenChat key={id} base="/vendor/messages" thread={id} vendor="" /></VendorPage>;
}
