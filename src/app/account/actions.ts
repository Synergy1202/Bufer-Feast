"use server";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { isDemoMode } from "@/lib/demo/mode";
import { authClient } from "@/lib/server/auth";
import { setDemoUser } from "@/lib/demo/session";

async function getSupabaseClient() {
  if (isDemoMode()) return authClient();
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        name: "jie_bulk_order-customer-auth",
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Ignore in server actions
          }
        },
      },
    }
  );
}

export async function updateFullName(fullName: string) {
  const supabase = await getSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated. Please log in again.");

  const clean = String(fullName ?? "").trim().slice(0, 120);
  if (clean.length < 2) throw new Error("Please enter your name.");

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: clean })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { success: true };
}

export async function updatePhone(phone: string) {
  const supabase = await getSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated. Please log in again.");

  const clean = String(phone ?? "").trim().slice(0, 30);
  if (clean.length < 7) throw new Error("Please enter a valid phone number.");

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, phone: clean })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { success: true };
}

export async function updateProfileDetails(input: {
  fullName: string;
  birthday?: string;
  marketingOptIn: boolean;
}) {
  const supabase = await getSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated. Please log in again.");

  const cleanName = String(input.fullName ?? "").trim().slice(0, 120);
  if (cleanName.length < 2) throw new Error("Please enter your name.");

  const birthdayRaw = String(input.birthday ?? "").trim();
  let birthday: string | null = null;
  if (birthdayRaw) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(birthdayRaw)
      ? birthdayRaw
      : (() => {
          const m = birthdayRaw.match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
          if (!m) return null;
          const day = m[1].padStart(2, "0");
          const month = m[2].padStart(2, "0");
          return `2000-${month}-${day}`;
        })();
    if (!iso || Number.isNaN(new Date(iso).getTime())) {
      throw new Error("Enter birthday as DD/MM or YYYY-MM-DD.");
    }
    birthday = iso;
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      full_name: cleanName,
      birthday,
      marketing_opt_in: !!input.marketingOptIn,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { success: true };
}

export async function addAddress(
  label: string,
  address: string,
  location?: { latitude: number; longitude: number; placeId: string } | null,
) {
  const supabase = await getSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated. Please log in again.");

  const cleanLabel = String(label ?? "").trim().slice(0, 50);
  const cleanAddress = String(address ?? "").trim().slice(0, 500);
  if (!cleanLabel || cleanAddress.length < 5) {
    throw new Error("Please enter a label and a full delivery address.");
  }

  const latitude = Number(location?.latitude);
  const longitude = Number(location?.longitude);
  const hasCoordinates =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;

  const { error } = await supabase.from("saved_addresses").insert({
    user_id: user.id,
    label: cleanLabel,
    address: cleanAddress,
    latitude: hasCoordinates ? latitude : null,
    longitude: hasCoordinates ? longitude : null,
    place_id: hasCoordinates ? String(location?.placeId ?? "").slice(0, 255) || null : null,
  });
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function deleteAddress(addressId: string) {
  const supabase = await getSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated. Please log in again.");

  const { error } = await supabase.from("saved_addresses").delete().eq("id", addressId).eq("user_id", user.id);
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function logout(): Promise<{ success: boolean }> {
  if (isDemoMode()) {
    await setDemoUser(null);
    return { success: true };
  }
  const supabase = await getSupabaseClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
  return { success: true };
}

export async function logoutOtherDevices(): Promise<{ success: boolean }> {
  if (isDemoMode()) return { success: true };
  const supabase = await getSupabaseClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) throw new Error(error.message);
  return { success: true };
}

export const logoutUser = logout;