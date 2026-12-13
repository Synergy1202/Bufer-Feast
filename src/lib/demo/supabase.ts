import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { demoClient } from "./client";
import { isDemoMode } from "./mode";

/**
 * Drop-in for createClient from @supabase/supabase-js in server code: in demo
 * mode it returns the in-memory demo client instead.
 */
export const createClient = ((...args: Parameters<typeof createSupabaseClient>) =>
  isDemoMode()
    ? demoClient()
    : createSupabaseClient(...args)) as typeof createSupabaseClient;

/** Supabase URL and public key, or placeholders in demo mode. */
export function publicSupabaseEnv() {
  if (isDemoMode()) return { url: "http://demo.invalid", key: "demo" };
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}
