const KITCHEN_LOGOS = [
  "/demo/logos/mama-tolu.png",
  "/demo/logos/bukka-republic.png",
  "/demo/logos/iya-basira.png",
];

const KITCHEN_LOGO_MATCHES: { pattern: RegExp; src: string }[] = [
  { pattern: /mama|tolu/i, src: "/demo/logos/mama-tolu.png" },
  { pattern: /bukka|republic/i, src: "/demo/logos/bukka-republic.png" },
  { pattern: /iya|basira/i, src: "/demo/logos/iya-basira.png" },
];

const FOOD_IMAGE_MATCHES: { pattern: RegExp; src: string }[] = [
  { pattern: /moin|moi moi|moi-moi/i, src: "/demo/food/moi-moi.jpg" },
  { pattern: /asun|goat|suya/i, src: "/demo/food/asun.jpg" },
  { pattern: /small chop|samosa|puff|spring roll/i, src: "/demo/food/small-chops.jpg" },
  { pattern: /okra/i, src: "/demo/food/okra-soup.jpg" },
  { pattern: /amala|ewedu|gbegiri/i, src: "/demo/food/amala-ewedu.jpg" },
  { pattern: /pounded yam|egusi/i, src: "/demo/food/pounded-yam-egusi.jpg" },
  { pattern: /ofada/i, src: "/demo/food/ofada-rice.jpg" },
  { pattern: /fried rice/i, src: "/demo/food/fried-rice.jpg" },
  { pattern: /jollof|rice/i, src: "/demo/food/jollof-rice.jpg" },
  { pattern: /soup|stew/i, src: "/demo/food/okra-soup.jpg" },
];

export const DEFAULT_FOOD_IMAGE = "/demo/food/jollof-rice.jpg";

function stableIndex(seed: string, length: number) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return hash % length;
}

export function sampleKitchenLogo(seed?: string | null) {
  const text = (seed ?? "").trim();
  for (const match of KITCHEN_LOGO_MATCHES) {
    if (match.pattern.test(text)) return match.src;
  }
  return KITCHEN_LOGOS[stableIndex(text || "bufer feast", KITCHEN_LOGOS.length)];
}

export function sampleFoodImage(title?: string | null, category?: string | null) {
  const text = `${title ?? ""} ${category ?? ""}`;
  for (const match of FOOD_IMAGE_MATCHES) {
    if (match.pattern.test(text)) return match.src;
  }
  return DEFAULT_FOOD_IMAGE;
}
