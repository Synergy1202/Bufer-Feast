"use client";

import { AlertCircle, CheckCircle, ImageIcon, Store } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { type LogoState, updateKitchenLogo } from "./logo-actions";

export function KitchenLogoForm({
  logoUrl,
  kitchenName,
}: {
  logoUrl: string | null;
  kitchenName: string;
}) {
  const [state, formAction, pending] = useActionState<LogoState, FormData>(
    updateKitchenLogo,
    { ok: true, message: "", logoUrl },
  );
  const saved = state?.logoUrl ?? null;
  const [chosen, setChosen] = useState<string | null>(null);

  // A preview of the picked file until it's saved; then the saved logo.
  useEffect(() => {
    if (state?.message) setChosen(null);
  }, [state]);
  useEffect(() => () => {
    if (chosen) URL.revokeObjectURL(chosen);
  }, [chosen]);

  const preview = chosen ?? saved;

  return (
    <form
      action={formAction}
      className="bg-white rounded-2xl border border-[#E7E5E4] shadow-sm p-8 mb-8"
    >
      <h2 className="text-lg font-bold text-[#1C1917] mb-2 flex items-center gap-2 border-b border-[#E7E5E4] pb-4">
        <Store size={20} className="text-[#EA580C]" />
        Kitchen Logo
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Customers see your logo as your kitchen&apos;s picture on the home
        page, in search results and at the top of your kitchen page. Without
        one, they see the photo of your first published dish.
      </p>

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E7E5E4] bg-[#FDFBF7]">
          {preview ? (
            // biome-ignore lint/performance/noImgElement: a local preview or a Supabase storage URL, which next/image isn't configured for.
            <img src={preview} alt={`${kitchenName} logo`} className="size-full object-contain p-2" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs text-gray-400">
              <ImageIcon size={24} aria-hidden />
              No logo yet
            </span>
          )}
        </div>

        <div className="flex-1 space-y-3">
          <div className="space-y-1">
            <label htmlFor="logo" className="text-xs font-bold text-gray-500 uppercase">
              {saved ? "Replace logo" : "Upload logo"}
            </label>
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                setChosen(file ? URL.createObjectURL(file) : null);
              }}
              className="w-full px-4 py-3 bg-[#FDFBF7] border border-[#E7E5E4] rounded-xl file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#84CC16] file:text-[#1C1917] hover:file:bg-[#A3E635] transition-all cursor-pointer"
            />
            <p className="text-xs text-gray-400">
              Square pictures work best, at least 400 × 400 pixels. JPG, PNG
              or WebP, up to 2 MB.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              name="intent"
              value="upload"
              disabled={pending}
              className="px-6 py-3 bg-[#84CC16] text-[#1C1917] font-bold rounded-xl hover:bg-[#A3E635] transition-all disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save logo"}
            </button>
            {saved && (
              <button
                type="submit"
                name="intent"
                value="remove"
                formNoValidate
                disabled={pending}
                className="px-6 py-3 border border-[#E7E5E4] text-[#1C1917] font-bold rounded-xl hover:bg-[#F5F5F4] transition-all disabled:opacity-60"
              >
                Remove logo
              </button>
            )}
          </div>

          {state?.message && (
            <p
              role={state.ok ? "status" : "alert"}
              className={`text-sm flex items-center gap-2 ${state.ok ? "text-green-700" : "text-red-600"}`}
            >
              {state.ok ? <CheckCircle size={16} aria-hidden /> : <AlertCircle size={16} aria-hidden />}
              {state.message}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
