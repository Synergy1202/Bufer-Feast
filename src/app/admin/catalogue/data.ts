import "server-only";
import type { BadgeStatus } from "@/components/ds/status-badge";
import type { HiddenDish } from "@/lib/server/dish-moderation";

export type AdminDish = {
  id: string;
  vendor_id: string | null;
  title: string | null;
  description: string | null;
  category: string | null;
  price_per_serving: number | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
  allergens: string | null;
  image_url: string | null;
  status: string | null;
  created_at: string | null;
};

export const DISH_COLUMNS = `
  id, vendor_id, title, description, category, price_per_serving,
  min_order_quantity, max_supply_limit, cut_off_time, allergens, image_url,
  status, created_at
`;

export function dishBadge(
  dish: Pick<AdminDish, "status">,
  hidden: HiddenDish | undefined,
): { status: BadgeStatus; label?: string } {
  if (dish.status === "published") return { status: "Published", label: "Live" };
  if (hidden) return { status: "Suspended", label: "Hidden by admin" };
  return { status: "Draft" };
}
