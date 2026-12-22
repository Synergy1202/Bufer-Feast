import { cn } from "cn";
import { SampleImage } from "@/components/ds/sample-image";
import type { KitchenCoverImage } from "@/lib/kitchen-covers";
import { sampleKitchenLogo } from "@/lib/sample-images";

/**
 * A kitchen's cover picture: its logo, shown whole on a plain background so
 * it isn't cropped; or else one of its dish photos, filling the space; or the
 * sample logo when it has neither.
 */
export function KitchenCover({
  cover,
  label,
  name = label,
  className,
}: {
  cover: KitchenCoverImage | null | undefined;
  /** Text on the placeholder. */
  label: string;
  /** The kitchen's name, for the logo's alt text. */
  name?: string;
  className?: string;
}) {
  if (!cover) {
    return (
      <SampleImage
        src={sampleKitchenLogo(label)}
        alt={`Sample logo for ${name}`}
        width={480}
        height={320}
        className={cn(
          "w-full rounded-card border-line border-b bg-surface object-contain p-4",
          className,
        )}
      />
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: logos and dish photos come from Supabase storage, which next/image isn't configured for.
    <img
      src={cover.src}
      alt={cover.kind === "logo" ? `${name} logo` : ""}
      loading="lazy"
      className={cn(
        "w-full rounded-card",
        cover.kind === "logo" ? "border-line border-b bg-surface object-contain p-4" : "object-cover",
        className,
      )}
    />
  );
}
