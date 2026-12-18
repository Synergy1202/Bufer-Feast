"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { logoutCustomer } from "@/lib/auth-store";

/** The admin sidebar's Sign Out: ends the session, then opens the sign-in page. */
export function AdminSignOut() {
  const [pending, start] = useTransition();
  const signOut = () =>
    start(async () => {
      try {
        await logoutCustomer();
      } finally {
        window.location.href = "/login";
      }
    });

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className="flex w-full items-center gap-3 px-4 py-3 rounded-xl text-left text-red-300 hover:bg-red-500/10 disabled:opacity-60"
    >
      <LogOut size={18} />
      {pending ? "Signing out…" : "Sign Out"}
    </button>
  );
}
