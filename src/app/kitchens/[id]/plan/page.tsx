import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readDeliveryPlan } from "@/lib/delivery-plan";
import { loadStorefront, UUID } from "../load-storefront";
import { PlanBuilder } from "./plan-builder";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Plan your order",
};

export default async function KitchenPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const result = await loadStorefront(id);
  if (result.status === "missing") notFound();

  return (
    <PlanBuilder
      kitchenId={id}
      vendor={result.status === "ok" ? result.vendor : null}
      menus={result.status === "ok" ? result.menus : []}
      loadFailed={
        result.status === "failed" ||
        (result.status === "ok" && result.menusFailed)
      }
      plan={readDeliveryPlan(query)}
    />
  );
}
