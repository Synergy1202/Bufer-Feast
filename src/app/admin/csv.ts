import "server-only";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";

type Cell = string | number | null | undefined;

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (starting
 * with = + - @ or a tab) gets a leading apostrophe, so a customer's name or
 * address can't run anything when the file is opened.
 */
function cell(value: Cell) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Sends rows as a CSV download, for admins only, and logs the export.
 * Returns 403 for anyone else.
 */
export async function csvDownload(
  name: string,
  load: () => Promise<Cell[][]>,
  details: Record<string, unknown>,
) {
  let adminId: string;
  try {
    adminId = (await requireAdmin()).id;
  } catch {
    return new Response("Only admins can download this.", { status: 403 });
  }

  const rows = await load();
  await recordAdminAudit({
    adminUserId: adminId,
    action: "report_exported",
    notes: name,
    metadata: { ...details, rows: rows.length - 1 },
  });

  // A byte order mark so Excel reads the ₦ sign and names correctly.
  const body = `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

/** "2026-12-18 10:42" in Lagos time, for spreadsheets. */
export function csvDateTime(value: string | null | undefined) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
