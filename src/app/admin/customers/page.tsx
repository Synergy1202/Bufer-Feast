import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { isPaid } from "../admin-data";
import {
  AdminPage,
  EmptyState,
  masked,
  SearchField,
  shortDateTime,
  shortDay,
  Table,
  TabLinks,
} from "../admin-ui";

export const dynamic = "force-dynamic";

type CustomerRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
  created_at: string | null;
};

type SupportRow = {
  id: string;
  email: string | null;
  subject: string | null;
  message: string | null;
  status: string | null;
  created_at: string | null;
};

const TABS = {
  all: "All customers",
  support: "Open support messages",
} as const;
type Tab = keyof typeof TABS;

const isOpen = (request: SupportRow) => (request.status ?? "open") === "open";
const emailKey = (email: string | null | undefined) => (email ?? "").trim().toLowerCase();

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.tab && params.tab in TABS ? (params.tab as Tab) : "all";
  const query = (params.q ?? "").trim().toLowerCase();

  const client = adminClient();
  const [customerResult, orderResult, supportResult] = await Promise.all([
    client
      .from("profiles")
      .select("id, full_name, email, phone, status, created_at")
      .eq("role", "customer")
      .order("created_at", { ascending: false }),
    client.from("orders").select("user_id, payment_status, created_at"),
    client
      .from("support_requests")
      .select("id, email, subject, message, status, created_at")
      .order("created_at", { ascending: false }),
  ]);
  if (customerResult.error) throw new Error(`Could not load customers: ${customerResult.error.message}`);
  if (orderResult.error) throw new Error(`Could not load orders: ${orderResult.error.message}`);
  if (supportResult.error) {
    // Support messages are useful here but not essential to the list.
    console.error("Support requests could not be loaded:", supportResult.error.message);
  }

  const customers = (customerResult.data ?? []) as unknown as CustomerRow[];
  const support = (supportResult.data ?? []) as unknown as SupportRow[];

  const orders = new Map<string, { count: number; last: string | null }>();
  for (const order of (orderResult.data ?? []) as {
    user_id: string | null;
    payment_status: string | null;
    created_at: string;
  }[]) {
    if (!order.user_id || !isPaid(order)) continue;
    const entry = orders.get(order.user_id) ?? { count: 0, last: null };
    entry.count += 1;
    if (!entry.last || order.created_at > entry.last) entry.last = order.created_at;
    orders.set(order.user_id, entry);
  }

  const openByEmail = new Map<string, number>();
  for (const request of support.filter(isOpen)) {
    const key = emailKey(request.email);
    openByEmail.set(key, (openByEmail.get(key) ?? 0) + 1);
  }
  const withOpen = customers.filter((customer) => openByEmail.has(emailKey(customer.email)));

  const shown = (tab === "support" ? withOpen : customers).filter((customer) => {
    if (!query) return true;
    return [customer.full_name, customer.email, customer.phone].some((value) =>
      value?.toLowerCase().includes(query),
    );
  });

  const nameByEmail = new Map(
    customers.map((customer) => [emailKey(customer.email), customer.full_name]),
  );
  const openMessages = support.filter(isOpen);
  const tabHref = (key: Tab) => (key === "all" ? "/admin/customers" : `/admin/customers?tab=${key}`);

  return (
    <AdminPage
      title="Customers"
      meta={
        <TabLinks
          label="Customer lists"
          tabs={(Object.keys(TABS) as Tab[]).map((key) => ({
            href: tabHref(key),
            label: `${TABS[key]} · ${key === "all" ? customers.length : withOpen.length}`,
            current: key === tab,
          }))}
        />
      }
    >
      <form className="flex flex-wrap items-center gap-2" action="/admin/customers">
        {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
        <SearchField
          label="Search customers"
          placeholder="Name, email or phone"
          defaultValue={params.q}
        />
        <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
          Search
        </button>
        {query && (
          <Link
            href={tabHref(tab)}
            className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline"
          >
            Clear
          </Link>
        )}
      </form>

      <Table
        label={TABS[tab]}
        head={["Customer", "Phone", "Paid orders", "Last order", "Support", "Joined", "Status"]}
        empty={
          shown.length === 0 ? (
            query ? (
              <EmptyState title="No customers match">Try another name, email or phone number.</EmptyState>
            ) : tab === "support" ? (
              <EmptyState title="No open support messages" />
            ) : (
              <EmptyState title="No customers yet">Customer accounts appear here once people sign up.</EmptyState>
            )
          ) : undefined
        }
      >
        {shown.map((customer) => {
          const history = orders.get(customer.id);
          const open = openByEmail.get(emailKey(customer.email)) ?? 0;
          return (
            <tr key={customer.id}>
              <td>
                <span className="type-body-s-strong text-fg">{customer.full_name || "No name given"}</span>
                {customer.email && (
                  <span className="type-caption block text-fg-secondary">{customer.email}</span>
                )}
              </td>
              <td className="type-body-s whitespace-nowrap">{masked(customer.phone) ?? "—"}</td>
              <td className="type-body-s">{history?.count ?? 0}</td>
              <td className="type-body-s whitespace-nowrap">{shortDay(history?.last) ?? "—"}</td>
              <td className="type-body-s whitespace-nowrap">{open > 0 ? `${open} open` : "—"}</td>
              <td className="type-body-s whitespace-nowrap">{shortDay(customer.created_at) ?? "—"}</td>
              <td>
                {customer.status === "suspended" ? (
                  <StatusBadge status="Suspended" />
                ) : (
                  <StatusBadge status="Verified" label="Active" />
                )}
              </td>
            </tr>
          );
        })}
      </Table>

      <Card className="flex flex-col gap-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-heading-s">Open support messages</h2>
          <Link
            href="/admin/support"
            className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
          >
            Open the support inbox
          </Link>
        </div>
        <p className="type-caption text-fg-secondary">
          Sent from the Contact Support page. Open one to reply, add notes and
          close it.
        </p>
        {supportResult.error ? (
          <p className="type-body-s mt-2 text-danger">Support messages couldn't be loaded.</p>
        ) : openMessages.length === 0 ? (
          <p className="type-body-s mt-2 text-fg-secondary">No open messages.</p>
        ) : (
          <ul className="mt-2 flex flex-col">
            {openMessages.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-start gap-x-4 gap-y-2 border-line border-t py-3 first:border-t-0"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link
                    href={`/admin/support/${request.id}`}
                    className="focus-ring type-body-m-strong self-start rounded-control text-fg hover:underline"
                  >
                    {request.subject || "No subject"}
                  </Link>
                  <span className="type-caption text-fg-secondary">
                    {nameByEmail.get(emailKey(request.email)) || "Not a customer account"} · {request.email} ·{" "}
                    {shortDateTime(request.created_at)}
                  </span>
                  {request.message && (
                    <p className="type-body-s mt-1 line-clamp-2 text-fg-secondary">{request.message}</p>
                  )}
                </div>
                {request.email && (
                  <a
                    href={`mailto:${request.email}?subject=${encodeURIComponent(`Re: ${request.subject ?? "Your message to Bufer Feast"}`)}`}
                    className={buttonClasses({ variant: "secondary", size: "m" })}
                  >
                    Reply by email
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminPage>
  );
}
