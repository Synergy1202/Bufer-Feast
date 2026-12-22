// Parts of a vendor application an admin can ask the applicant to send again
// (the "Application needs changes" screen, V05). Safe to import anywhere.

export const CHANGE_ITEMS = {
  id_document: {
    label: "Valid ID",
    current: "Your current ID document",
    column: "id_document_url",
    filePrefix: "identity",
  },
  cac_document: {
    label: "CAC certificate",
    current: "Your current CAC certificate",
    column: "cac_document_url",
    filePrefix: "cac",
  },
} as const;

export type ChangeItem = keyof typeof CHANGE_ITEMS;

export function isChangeItem(value: unknown): value is ChangeItem {
  return typeof value === "string" && Object.hasOwn(CHANGE_ITEMS, value);
}

/** The requested items saved on an application, ignoring anything unknown. */
export function changeItems(value: unknown): ChangeItem[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isChangeItem))];
}

/** True while an admin's request for changes is waiting on the applicant. */
export function hasOpenChangeRequest(application: {
  changes_requested_at?: string | null;
  changes_requested_items?: unknown;
} | null | undefined) {
  return Boolean(
    application?.changes_requested_at &&
      changeItems(application.changes_requested_items).length > 0,
  );
}
