import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { Card } from "@/components/ds/card";
import { Button } from "@/components/ds/button";
import { Alert } from "@/components/ds/alert";
import { AdminPage } from "../admin-ui";
import { markFlagReviewed } from "./actions";

export const dynamic = "force-dynamic";
export default async function ChatFlags() {
  await requireAdmin();
  const admin = adminClient();
  const { data, error } = await admin.from("kitchen_message_flags")
    .select("id, sender_id, conversation_id, reason, body, created_at, reviewed_at")
    .order("created_at", { ascending: false }).limit(100);
  const flags = data ?? [];
  const ids = [...new Set(flags.map(flag => flag.sender_id))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: profiles } = await admin.from("profiles").select("id, role, full_name, business_name").in("id", ids);
    for (const profile of profiles ?? []) names.set(profile.id, (profile.business_name || profile.full_name || "Account") + " (" + profile.role + ")");
  }
  return (
    <AdminPage title="Flagged messages">
      <p className="type-body-s text-fg-secondary">Messages blocked for possible off-platform contact or payment. A flag is not proof of a violation; review each attempt before taking action. Only blocked attempts are shown here.</p>
      {error ? <Alert tone="warning" title="Moderation unavailable">The messaging database could not be loaded.</Alert> : flags.length === 0 ? <Card><p className="type-body-m">No flagged messages yet.</p></Card> :
        <div className="grid gap-3">{flags.map(flag => (
          <Card key={flag.id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="type-heading-s">{flag.reason}</h2><span className="type-caption text-fg-secondary">{flag.reviewed_at ? "Reviewed" : "Awaiting review"}</span></div>
            <p className="type-body-s text-fg-secondary">{names.get(flag.sender_id) || "Account"} · {new Date(flag.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}</p>
            <p className="type-body-m whitespace-pre-wrap break-words rounded-control bg-quiet p-3">{flag.body}</p>
            <span className="type-caption text-fg-secondary">Account ID: {flag.sender_id}</span>
            {!flag.reviewed_at && <form action={markFlagReviewed}><input type="hidden" name="id" value={flag.id} /><Button size="m" type="submit" variant="secondary">Mark reviewed</Button></form>}
          </Card>
        ))}</div>}
    </AdminPage>
  );
}
