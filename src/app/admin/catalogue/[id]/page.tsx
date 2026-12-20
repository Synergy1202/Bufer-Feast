import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "@/components/ds/card";
import { SampleImage } from "@/components/ds/sample-image";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { sampleFoodImage } from "@/lib/sample-images";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadHiddenDishes } from "@/lib/server/dish-moderation";
import { loadPeople } from "../../admin-data";
import { AdminPage, shortDateTime, shortDay } from "../../admin-ui";
import { type AdminDish, DISH_COLUMNS, dishBadge } from "../data";
import { ModerateDish } from "./moderate-dish";

export const dynamic = "force-dynamic";

type AuditRow = {
  action: string;
  admin_user_id: string | null;
  notes: string | null;
  metadata: { menu_id?: string } | null;
  created_at: string;
};

export default async function AdminDishPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const client = adminClient();
  const [dishResult, auditResult] = await Promise.all([
    client.from("menus").select(DISH_COLUMNS).eq("id", id).maybeSingle(),
    client
      .from("admin_audit_logs")
      .select("action, admin_user_id, notes, metadata, created_at")
      .in("action", ["dish_hidden", "dish_restored"])
      .order("created_at", { ascending: true }),
  ]);
  if (dishResult.error) throw new Error(dishResult.error.message);
  if (auditResult.error) throw new Error(auditResult.error.message);
  const dish = dishResult.data as unknown as AdminDish | null;
  if (!dish) notFound();

  const audit = ((auditResult.data ?? []) as unknown as AuditRow[]).filter(
    (row) => row.metadata?.menu_id === id,
  );
  const [hidden, people] = await Promise.all([
    loadHiddenDishes(client, [id]),
    loadPeople([dish.vendor_id, ...audit.map((row) => row.admin_user_id)]),
  ]);
  const hiddenInfo = hidden.get(id);
  const kitchen = people.get(dish.vendor_id ?? "");
  const stage = dish.status === "published" ? "live" : hiddenInfo ? "hidden" : "draft";

  const history = [
    ...(dish.created_at ? [{ at: dish.created_at, text: "Dish added by the vendor", detail: null as string | null }] : []),
    ...audit.map((row) => ({
      at: row.created_at,
      text: `${people.get(row.admin_user_id ?? "")?.name ?? "An admin"} ${row.action === "dish_hidden" ? "hid the dish" : "published the dish again"}`,
      detail: row.notes,
    })),
  ];

  return (
    <AdminPage
      title={dish.title || "Untitled dish"}
      back={{ href: "/admin/catalogue", label: "Catalogue" }}
      meta={<StatusBadge {...dishBadge(dish, hiddenInfo)} />}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5">
        <Card className="flex flex-col gap-4 p-5">
          {dish.image_url ? (
            // biome-ignore lint/performance/noImgElement: vendor photos come from storage at any size
            <img
              src={dish.image_url}
              alt={dish.title ?? ""}
              className="aspect-[16/9] w-full rounded-card object-cover"
            />
          ) : (
            <SampleImage
              src={sampleFoodImage(dish.title, dish.category)}
              alt={`Sample photo for ${dish.title || "Untitled dish"}`}
              className="aspect-[16/9] w-full rounded-card object-cover"
            />
          )}
          {dish.description && <p className="type-body-m text-fg">{dish.description}</p>}
          <dl className="flex flex-col">
            <Detail label="Kitchen">
              {kitchen ? (
                <Link href={`/admin/vendors/${kitchen.id}`} className="focus-ring rounded-control hover:underline">
                  {kitchen.name}
                </Link>
              ) : (
                "Unknown kitchen"
              )}
            </Detail>
            <Detail label="Category">{dish.category ?? "—"}</Detail>
            <Detail label="Price">
              {dish.price_per_serving != null ? `${money(Number(dish.price_per_serving))} per serving` : "—"}
            </Detail>
            <Detail label="Minimum order">
              {dish.min_order_quantity ? `${dish.min_order_quantity} servings` : "—"}
            </Detail>
            {dish.max_supply_limit != null && (
              <Detail label="Most per order">{`${dish.max_supply_limit} servings`}</Detail>
            )}
            {dish.cut_off_time && (
              <Detail label="Same-day order cut-off">{dish.cut_off_time.slice(0, 5)}</Detail>
            )}
            <Detail label="Allergens">
              {dish.allergens?.trim() ? dish.allergens : <span className="text-warning">Not stated</span>}
            </Detail>
            <Detail label="Added">{shortDay(dish.created_at) ?? "—"}</Detail>
          </dl>
          {stage === "live" && (
            <Link
              href={`/menus/${dish.id}`}
              target="_blank"
              className="focus-ring type-body-s-strong self-start rounded-control text-fg-action hover:underline"
            >
              See it as customers do<span className="sr-only"> (opens in a new tab)</span>
            </Link>
          )}
        </Card>

        <div className="flex flex-col gap-4 lg:gap-5">
          <ModerateDish menuId={dish.id} stage={stage} hiddenReason={hiddenInfo?.reason ?? null} />
          <Card className="flex flex-col gap-2 p-5">
            <h2 className="type-heading-s">Action history</h2>
            <ol className="flex flex-col">
              {history.map((event, index) => (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: events can share a time
                  key={index}
                  className="grid grid-cols-[92px_1fr] gap-3 border-line border-t py-2.5 first:border-t-0"
                >
                  <span className="type-caption text-fg-secondary">{shortDateTime(event.at)}</span>
                  <span className="type-body-s text-fg">
                    {event.text}
                    {event.detail && <span className="type-caption block text-fg-secondary">{event.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-line border-t py-2.5 first:border-t-0 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-s-strong text-fg sm:text-right">{children}</dd>
    </div>
  );
}
