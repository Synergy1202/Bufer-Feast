// Shared by the catalogue page, the dish editor and the save action.

export const CATEGORIES = [
  "Party Trays & Platters",
  "Swallows & Soups",
  "Rice Dishes",
  "Pasta & Noodles",
  "Continental Dishes",
  "Bulk Meal Packs",
  "Sides, Proteins & Extras",
] as const;

// The 14 allergens food businesses commonly have to declare.
export const ALLERGENS = [
  "Gluten",
  "Egg",
  "Milk",
  "Peanut",
  "Tree nuts",
  "Soy",
  "Fish",
  "Shellfish",
  "Sesame",
  "Celery",
  "Mustard",
  "Sulphites",
  "Lupin",
  "Molluscs",
] as const;

export const NO_ALLERGENS = "None of the common allergens";

/**
 * Splits a stored allergens text into the chips it matches and anything else
 * the vendor wrote. Older dishes have free text, so nothing is lost.
 */
export function parseAllergens(stored: string | null) {
  const text = stored?.trim() ?? "";
  if (!text) return { none: false, chosen: [] as string[], notes: "" };
  if (text.startsWith(NO_ALLERGENS)) {
    return {
      none: true,
      chosen: [] as string[],
      notes: text.slice(NO_ALLERGENS.length).replace(/^[.\s]+/, ""),
    };
  }
  const [list, ...rest] = text.split(". ");
  const parts = list.split(",").map((part) => part.trim());
  const chosen = ALLERGENS.filter((name) =>
    parts.some((part) => part.toLowerCase() === name.toLowerCase()),
  );
  if (chosen.length === parts.length) {
    return { none: false, chosen: [...chosen], notes: rest.join(". ") };
  }
  return { none: false, chosen: [] as string[], notes: text };
}

export function formatAllergens(
  none: boolean,
  chosen: string[],
  notes: string,
) {
  const extra = notes.trim();
  if (none) return extra ? `${NO_ALLERGENS}. ${extra}` : NO_ALLERGENS;
  const list = ALLERGENS.filter((name) => chosen.includes(name)).join(", ");
  return [list, extra].filter(Boolean).join(". ");
}
