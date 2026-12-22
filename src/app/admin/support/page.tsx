import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { StatusBadge } from "@/components/ds/status-badge";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import {
  emailKey,
  isOpenSupport,
  loadSenders,
  loadSupportEvents,
  loadSupportRequests,
  senderKind,
} from "@/lib/server/support";
import {
  AdminPage,
  EmptyState,
  FilterSelect,
  SearchField,
  shortDateTime,
  Table,
  TabLinks,
} from "../admin-ui";

export const dynamic = "force-dynamic";

const FROM = {
  "": "Anyone",
  customer: "Customers",
  vendor: "Kitchens",
  none: "No account",
} as const;
type From = keyof typeof FROM;

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; from?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "closed" ? "closed" : "open";
  const from: From = params.from && params.from in FROM ? (params.from as From) : "";
  const query = (params.q ?? "").trim().toLowerCase();

  const client = adminClient();
  const [requests, events] = await Promise.all([loadSupportRequests(client), loadSupportEvents(client)]);
  const senders = await loadSenders(client, requests.map((request) => request.email));

  const open = requests.filter(isOpenSupport);
  const closed = requests.filter((request) => !isOpenSupport(request));
  // Oldest open message first: it has waited longest.
  const shown = (tab === "open" ? [...open].reverse() : closed).filter((request) => {
    const sender = senders.get(emailKey(request.email));
    if (from === "none" && sender) return false;
    if (from === "vendor" && sender?.role !== "vendor") return false;
    if (from === "customer" && (!sender || sender.role === "vendor" || sender.role === "admin")) return false;
    if (!query) return true;
    return [request.email, request.subject, request.message, sender?.name].some((value) =>
      value?.toLowerCase().includes(query),
    );
  });
  const filtered = Boolean(query || from);
  const tabHref = (key: "open" | "closed") => (key === "open" ? "/admin/support" : "/admin/support?tab=closed");

  return (
    <AdminPage
      title="Support"
      meta={
        <TabLinks
          label="Support messages"
          tabs={[
            { href: tabHref("open"), label: `Open · ${open.length}`, current: tab === "open" },
            { href: tabHref("closed"), label: `Closed · ${closed.length}`, current: tab === "closed" },
          ]}
        />
      }
    >
      <p className="type-body-s text-fg-secondary">
        Messages sent from the Contact Support page. Reply by email, then
        close the message. Notes are for admins only. Messages sent on
        WhatsApp or straight to the support email don't appear here.
      </p>

      <form className="flex flex-wrap items-center gap-2" action="/admin/support">
        {tab !== "open" && <input type="hidden" name="tab" value={tab} />}
        <SearchField label="Search messages" placeholder="Email, subject or message" defaultValue={params.q} />
        <FilterSelect
          name="from"
          label="From"
          value={from}
          options={(Object.keys(FROM) as From[]).map((value) => ({ value, label: FROM[value] }))}
        />
        <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
          Apply
        </button>
        {filtered && (
          <Link
            href={tabHref(tab)}
            className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline"
          >
            Clear
          </Link>
        )}
      </form>

      <Table
        label={tab === "open" ? "Open messages" : "Closed messages"}
        head={["Received", "Message", "From", "Notes", "Status"]}
        empty={
          shown.length === 0 ? (
            filtered ? (
              <EmptyState title="No messages match">Try another search or filter.</EmptyState>
            ) : (
              <EmptyState title={tab === "open" ? "No open messages" : "No closed messages yet"}>
                {tab === "open" ? "New messages from the Contact Support page appear here." : undefined}
              </EmptyState>
            )
          ) : undefined
        }
      >
        {shown.map((request) => {
          const sender = senders.get(emailKey(request.email));
          const history = events.get(request.id) ?? [];
          const notes = history.filter((event) => event.notes).length;
          const closedAt = [...history].reverse().find((event) => event.change === "closed")?.created_at;
          return (
            <tr key={request.id}>
              <td className="type-body-s whitespace-nowrap">{shortDateTime(request.created_at)}</td>
              <td className="max-w-[320px]">
                <Link
                  href={`/admin/support/${request.id}`}
                  className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                >
                  {request.subject || "No subject"}
                </Link>
                <span className="type-caption line-clamp-2 block text-fg-secondary">{request.message}</span>
              </td>
              <td className="type-body-s">
                {sender?.name ?? request.email ?? "No email"}
                <span className="type-caption block text-fg-secondary">
                  {senderKind(sender)}
                  {sender && request.email ? ` · ${request.email}` : ""}
                </span>
              </td>
              <td className="type-body-s whitespace-nowrap">{notes > 0 ? `${notes} note${notes === 1 ? "" : "s"}` : "—"}</td>
              <td>
                {isOpenSupport(request) ? (
                  <StatusBadge status="Pending review" label="Open" />
                ) : (
                  <span className="flex flex-col items-start gap-0.5">
                    <StatusBadge status="Delivered" label="Closed" />
                    {closedAt && <span className="type-caption text-fg-secondary">{shortDateTime(closedAt)}</span>}
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </AdminPage>
  );
}
