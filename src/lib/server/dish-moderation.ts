import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type HiddenDish = { at: string; reason: string | null };

/**
 * Which of the given dishes an admin has hidden, and why. Read on its own so
 * the pages that call it keep working (with nothing hidden) on a database
 * where 202612190002_dish_moderation.sql hasn't been run yet.
 */
export async function loadHiddenDishes(
  client: SupabaseClient,
  ids: string[],
): Promise<Map<string, HiddenDish>> {
  const hidden = new Map<string, HiddenDish>();
  if (ids.length === 0) return hidden;
  const { data, error } = await client
    .from("menus")
    .select("id, hidden_at, hidden_reason")
    .in("id", ids);
  if (error) {
    console.warn("Hidden dishes could not be read:", error.message);
    return hidden;
  }
  for (const row of (data ?? []) as {
    id: string;
    hidden_at: string | null;
    hidden_reason: string | null;
  }[]) {
    if (row.hidden_at) hidden.set(row.id, { at: row.hidden_at, reason: row.hidden_reason });
  }
  return hidden;
}
