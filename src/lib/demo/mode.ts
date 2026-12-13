// Demo mode runs the whole app on sample data held in server memory, so it
// can be shown and tested without Supabase, Paystack or Shipbubble.
//
// Turn it on with DEMO_MODE=true in .env.local. It never runs on a Vercel
// production deployment, even if the variable is set there by mistake.
//
// Safe to import from middleware: no Node-only imports here.

export const DEMO_COOKIE = "bufer-demo-user";

export function isDemoMode() {
  return (
    process.env.DEMO_MODE === "true" &&
    process.env.VERCEL_ENV !== "production"
  );
}
