// Special instructions the customer writes for each kitchen in the basket.
// Kept for the browser session and filled into the checkout form.

const STORAGE_KEY = "bufer-feast:kitchen-notes";
export const MAX_NOTE_LENGTH = 1000;

function readAll(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) ?? "{}",
    );
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

export function readKitchenNote(vendorId: string) {
  return readAll()[vendorId] ?? "";
}

export function saveKitchenNote(vendorId: string, note: string) {
  const notes = readAll();
  const trimmed = note.slice(0, MAX_NOTE_LENGTH);
  if (trimmed.trim()) notes[vendorId] = trimmed;
  else delete notes[vendorId];
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Storage may be unavailable in private browsing.
  }
}
