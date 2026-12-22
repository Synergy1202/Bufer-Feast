"use server";

import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";
import {
  getKitchenDistances,
  isCoordinate,
  type KitchenDistance,
} from "@/lib/server/kitchen-distance";

export async function kitchenDistancesFor(
  latitude: number,
  longitude: number,
): Promise<KitchenDistance[] | null> {
  if (!isCoordinate(latitude, longitude)) return [];

  const { url, key } = publicSupabaseEnv();
  const supabase = createClient(url as string, key as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return getKitchenDistances(supabase, latitude, longitude);
}
