import { notFound } from "next/navigation";
import { readDeliveryPlan } from "@/lib/delivery-plan";
import { loadStorefront, UUID } from "./load-storefront";
import { Storefront } from "./storefront";

export const dynamic = "force-dynamic";

export default async function KitchenPage({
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
    <Storefront
      vendor={result.status === "ok" ? result.vendor : null}
      menus={result.status === "ok" ? result.menus : []}
      reviews={result.status === "ok" ? result.reviews : null}
      loadFailed={
        result.status === "failed" ||
        (result.status === "ok" && result.menusFailed)
      }
      plan={readDeliveryPlan(query)}
      hasPlan={typeof query.guests === "string"}
    />
  );
}
