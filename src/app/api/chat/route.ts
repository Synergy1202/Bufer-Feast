import { verifiedCustomer } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { guard, readJson, reply } from "@/lib/server/http";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import { diversionReason } from "@/lib/chat-moderation";
import { AuthProblem } from "@/lib/server/problems";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Conversation = { id: string; customer_id: string; vendor_id: string; updated_at: string };

async function actor() {
  const user = await verifiedCustomer();
  if (!user) throw new AuthProblem("Sign in to use messages.", 401, "AUTH_REQUIRED");
  const admin = adminClient();
  const { data: profile, error } = await admin.from("profiles").select("role, status").eq("id", user.id).maybeSingle();
  if (error) throw new Error("Could not verify account.");
  if (profile?.role === "customer" && profile.status === "active") return { id: user.id, role: "customer" as const, admin };
  if (profile?.role === "vendor" && isApprovedVendorStatus(profile.status)) return { id: user.id, role: "vendor" as const, admin };
  throw new AuthProblem("Only active customers and approved kitchens can use messages.", 403, "FORBIDDEN");
}
async function approvedVendor(admin: ReturnType<typeof adminClient>, id: string) {
  const { data, error } = await admin.from("public_vendor_profiles").select("id, display_name").eq("id", id).maybeSingle();
  if (error) throw new Error("Could not verify kitchen.");
  return data;
}
function failure(error: unknown) {
  if (error instanceof AuthProblem) return reply({ error: error.message }, error.status);
  console.error("Kitchen messages request failed");
  return reply({ error: "Messages are temporarily unavailable. Please try again." }, 503);
}
export async function GET(request: Request) {
  try {
    guard(request);
    const { id, role, admin } = await actor();
    const url = new URL(request.url);
    const threadId = url.searchParams.get("thread") || "";
    const vendorId = url.searchParams.get("vendor") || "";
    const ownColumn = role === "customer" ? "customer_id" : "vendor_id";
    const otherColumn = role === "customer" ? "vendor_id" : "customer_id";
    const { data: rows, error } = await admin.from("kitchen_conversations").select("id, customer_id, vendor_id, updated_at").eq(ownColumn, id).order("updated_at", { ascending: false }).limit(100);
    if (error) throw new Error("Conversation lookup failed.");
    const threads = (rows ?? []) as Conversation[];
    const names = new Map<string, string>();
    const others = [...new Set(threads.map(t => t[otherColumn]))];
    if (others.length) {
      if (role === "customer") {
        const { data } = await admin.from("public_vendor_profiles").select("id, display_name").in("id", others);
        for (const row of data ?? []) names.set(row.id, row.display_name || "Partner kitchen");
      } else {
        const { data } = await admin.from("profiles").select("id, full_name").eq("role", "customer").in("id", others);
        for (const row of data ?? []) names.set(row.id, row.full_name?.trim() || "Customer");
      }
    }
    let selected: Conversation | undefined;
    let title = "";
    if (threadId) {
      if (!UUID.test(threadId)) return reply({ error: "Conversation not found." }, 404);
      // Always scope the requested ID to the current participant, including older threads.
      const { data, error: lookupError } = await admin.from("kitchen_conversations").select("id, customer_id, vendor_id, updated_at").eq("id", threadId).eq(ownColumn, id).maybeSingle();
      if (lookupError) throw new Error("Conversation lookup failed.");
      if (!data) return reply({ error: "Conversation not found." }, 404);
      selected = data as Conversation;
      title = names.get(selected[otherColumn]) || (role === "customer" ? "Partner kitchen" : "Customer");
    } else if (role === "customer" && vendorId) {
      if (!UUID.test(vendorId)) return reply({ error: "Kitchen not found." }, 404);
      const vendor = await approvedVendor(admin, vendorId);
      if (!vendor) return reply({ error: "This kitchen is unavailable." }, 404);
      title = vendor.display_name || "Partner kitchen";
      const { data, error: lookupError } = await admin.from("kitchen_conversations").select("id, customer_id, vendor_id, updated_at").eq("customer_id", id).eq("vendor_id", vendorId).maybeSingle();
      if (lookupError) throw new Error("Conversation lookup failed.");
      selected = (data ?? undefined) as Conversation | undefined;
    }
    let messages: { id: string; body: string; mine: boolean; created_at: string }[] = [];
    if (selected) {
      const { data, error } = await admin.from("kitchen_messages").select("id, sender_id, body, created_at").eq("conversation_id", selected.id).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error("Message lookup failed.");
      messages = (data ?? []).reverse().map(row => ({ id: row.id, body: row.body, mine: row.sender_id === id, created_at: row.created_at }));
    }
    return reply({ threads: threads.map(t => ({ id: t.id, title: names.get(t[otherColumn]) || (role === "customer" ? "Partner kitchen" : "Customer"), updated_at: t.updated_at })), title, threadId: selected?.id || null, messages });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    guard(request);
    const { id, role, admin } = await actor();
    const { body } = await readJson(request);
    if (!body || typeof body !== "object") return reply({ error: "Enter a message." }, 400);
    const input = body as { threadId?: unknown; vendorId?: unknown; text?: unknown };
    const message = typeof input.text === "string" ? input.text.trim() : "";
    if (!message || message.length > 1500) return reply({ error: "Use 1 to 1,500 characters." }, 400);
    const recent = new Date(Date.now() - 60_000).toISOString();
    const [sent, flagged] = await Promise.all([
      admin.from("kitchen_messages").select("id", { count: "exact", head: true }).eq("sender_id", id).gte("created_at", recent),
      admin.from("kitchen_message_flags").select("id", { count: "exact", head: true }).eq("sender_id", id).gte("created_at", recent),
    ]);
    if (sent.error || flagged.error) throw new Error("Rate check failed.");
    if ((sent.count || 0) + (flagged.count || 0) >= 12) return reply({ error: "Please wait a minute before sending another message." }, 429);
    let thread: Conversation | null = null;
    if (typeof input.threadId === "string" && UUID.test(input.threadId)) {
      const { data, error } = await admin.from("kitchen_conversations").select("id, customer_id, vendor_id, updated_at").eq("id", input.threadId).eq(role === "customer" ? "customer_id" : "vendor_id", id).maybeSingle();
      if (error) throw new Error("Conversation lookup failed.");
      thread = data as Conversation | null;
    } else if (role === "customer" && typeof input.vendorId === "string" && UUID.test(input.vendorId)) {
      if (!await approvedVendor(admin, input.vendorId)) return reply({ error: "This kitchen is unavailable." }, 404);
      const create = await admin.from("kitchen_conversations").upsert({ customer_id: id, vendor_id: input.vendorId }, { onConflict: "customer_id,vendor_id", ignoreDuplicates: true });
      if (create.error) throw new Error("Could not open conversation.");
      const { data, error } = await admin.from("kitchen_conversations").select("id, customer_id, vendor_id, updated_at").eq("customer_id", id).eq("vendor_id", input.vendorId).maybeSingle();
      if (error) throw new Error("Conversation lookup failed.");
      thread = data as Conversation | null;
    }
    if (!thread) return reply({ error: "Conversation not found." }, 404);
    const { data: customer, error: customerError } = await admin.from("profiles").select("role, status").eq("id", thread.customer_id).maybeSingle();
    if (customerError) throw new Error("Participant check failed.");
    if (customer?.role !== "customer" || customer.status !== "active" || !await approvedVendor(admin, thread.vendor_id)) return reply({ error: "This conversation is no longer accepting messages." }, 403);
    const reason = diversionReason(message);
    if (reason) {
      const { error } = await admin.from("kitchen_message_flags").insert({ conversation_id: thread.id, sender_id: id, reason, body: message });
      if (error) throw new Error("Flag save failed.");
      return reply({ error: "Message blocked. Please keep contact details, ordering and payment on Bufer Feast. This attempt was flagged for review.", threadId: thread.id }, 422);
    }
    const { error } = await admin.from("kitchen_messages").insert({ conversation_id: thread.id, sender_id: id, body: message });
    if (error) throw new Error("Message save failed.");
    await admin.from("kitchen_conversations").update({ updated_at: new Date().toISOString() }).eq("id", thread.id);
    return reply({ ok: true, threadId: thread.id }, 201);
  } catch (error) { return failure(error); }
}
