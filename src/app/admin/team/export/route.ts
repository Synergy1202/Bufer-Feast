import { csvDateTime, csvDownload } from "../../csv";
import { loadActivity, readFilters } from "../activity";

export const dynamic = "force-dynamic";

/** The activity log as shown on /admin/team, with the same filters. */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const filters = readFilters(params);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  return csvDownload(
    `bufer-feast-admin-activity-${filters.period}-${day}.csv`,
    async () => {
      const { entries } = await loadActivity(filters, 5000);
      return [
        ["When (Lagos)", "Admin", "What happened", "Reason or note", "Type", "Action code"],
        ...entries.map((entry) => [
          csvDateTime(entry.at),
          entry.adminName,
          entry.text,
          entry.detail,
          entry.typeLabel,
          entry.action,
        ]),
      ];
    },
    { report: "admin_activity", ...filters },
  );
}
