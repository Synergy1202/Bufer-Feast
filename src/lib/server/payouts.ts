import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isEarned, isInProgress, kitchenShareOf } from "@/lib/earnings";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { loadRefunds, type OrderRefund } from "@/lib/server/refunds";

/** A bank transfer an admin sent a kitchen, recorded by hand. */
export type KitchenPayout = {
  id: string;
  vendor_id: string;
  amount: number;
  paid_on: string;
  bank_reference: string | null;
  note: string | null;
  recorded_by: string;
  created_at: string;
};

const PAYOUT_COLUMNS = "id, vendor_id, amount, paid_on, bank_reference, note, recorded_by, created_at";

/**
 * Payouts, newest first: all of them, or a kitchen's. `available` is false
 * where 202612190006_kitchen_payouts.sql hasn't been run.
 */
export async function loadPayouts(client: SupabaseClient, vendorId?: string) {
  let query = client
    .from("kitchen_payouts")
    .select(PAYOUT_COLUMNS)
    .order("paid_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (vendorId) query = query.eq("vendor_id", vendorId);
  const { data, error } = await query;
  if (error) {
    console.warn("Payouts could not be read:", error.message);
    return { payouts: [] as KitchenPayout[], available: false };
  }
  return {
    payouts: ((data ?? []) as KitchenPayout[]).map((row) => ({ ...row, amount: Number(row.amount) })),
    available: true,
  };
}

export type EarnedOrder = {
  id: string;
  vendor_id: string | null;
  status: string;
  total_price: number | null;
  scheduled_time: string | null;
  created_at: string;
};

export type KitchenBalance = {
  vendorId: string;
  /** Delivered orders, newest first. */
  delivered: EarnedOrder[];
  /** Kitchen's share of delivered orders: food less commission. */
  earned: number;
  inProgress: number;
  inProgressCount: number;
  paidOut: number;
  /** Earned less paid out. Negative would mean paid too much. */
  owed: number;
  lastPayout: KitchenPayout | null;
  /** Refunds customers got on this kitchen's delivered orders. Not taken off. */
  refundsOnDelivered: number;
  payouts: KitchenPayout[];
  refunds: Map<string, OrderRefund[]>;
};

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * What each kitchen has earned, been paid and is still owed, all time. Pass a
 * kitchen's id for just that kitchen.
 */
export async function loadKitchenBalances(client: SupabaseClient, vendorId?: string) {
  let ordersQuery = client
    .from("orders")
    .select("id, vendor_id, status, total_price, scheduled_time, created_at")
    .eq("payment_status", "paid")
    .order("scheduled_time", { ascending: false, nullsFirst: false });
  if (vendorId) ordersQuery = ordersQuery.eq("vendor_id", vendorId);
  const [ordersResult, { payouts, available }] = await Promise.all([ordersQuery, loadPayouts(client, vendorId)]);
  if (ordersResult.error) throw new Error(`Could not load orders: ${ordersResult.error.message}`);
  const orders = (ordersResult.data ?? []) as EarnedOrder[];
  const refunds = await loadRefunds(
    client,
    orders.filter((order) => isEarned(order.status)).map((order) => order.id),
  );

  const balances = new Map<string, KitchenBalance>();
  const balance = (id: string) => {
    let entry = balances.get(id);
    if (!entry) {
      entry = {
        vendorId: id,
        delivered: [],
        earned: 0,
        inProgress: 0,
        inProgressCount: 0,
        paidOut: 0,
        owed: 0,
        lastPayout: null,
        refundsOnDelivered: 0,
        payouts: [],
        refunds: new Map(),
      };
      balances.set(id, entry);
    }
    return entry;
  };

  for (const order of orders) {
    if (!order.vendor_id) continue;
    const food = Number(order.total_price ?? 0);
    if (isEarned(order.status)) {
      const entry = balance(order.vendor_id);
      entry.delivered.push(order);
      entry.earned += kitchenShareOf(food);
      const orderRefunds = refunds.get(order.id);
      if (orderRefunds) {
        entry.refunds.set(order.id, orderRefunds);
        entry.refundsOnDelivered += orderRefunds.reduce((sum, refund) => sum + refund.amount, 0);
      }
    } else if (isInProgress(order.status)) {
      const entry = balance(order.vendor_id);
      entry.inProgress += kitchenShareOf(food);
      entry.inProgressCount += 1;
    }
  }
  for (const payout of payouts) {
    const entry = balance(payout.vendor_id);
    entry.payouts.push(payout);
    entry.paidOut += payout.amount;
    entry.lastPayout ??= payout;
  }
  for (const entry of balances.values()) {
    entry.earned = round(entry.earned);
    entry.paidOut = round(entry.paidOut);
    entry.owed = round(entry.earned - entry.paidOut);
  }
  return { balances, available };
}

export type PayoutInput = {
  vendorId: string;
  rawAmount: string;
  paidOn: string;
  reference: string;
  note: string;
};

const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/**
 * Checks and saves a transfer an admin has already sent from Bufer Feast's
 * bank, and logs it. No money moves from here. A payout can't be more than
 * the kitchen is owed. Callers check requireAdmin() first.
 */
export async function savePayout(
  adminId: string,
  input: PayoutInput,
): Promise<{ ok: false; message: string } | { ok: true; amount: number }> {
  const amount = round(Number(input.rawAmount));
  if (!input.rawAmount || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "Enter the amount sent, in naira." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paidOn) || input.paidOn > lagosToday()) {
    return { ok: false, message: "Enter the date the transfer was sent, today or earlier." };
  }
  if (input.reference.length < 3 || input.reference.length > 100) {
    return { ok: false, message: "Enter the bank's transfer reference (3 to 100 characters)." };
  }
  if (input.note.length > 500) {
    return { ok: false, message: "Keep the note under 500 characters." };
  }

  const admin = adminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", input.vendorId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (profile?.role !== "vendor") return { ok: false, message: "This kitchen couldn't be found." };

  const { balances, available } = await loadKitchenBalances(admin, input.vendorId);
  if (!available) {
    return {
      ok: false,
      message: "Payouts can't be recorded until the database update 202612190006_kitchen_payouts.sql has been run.",
    };
  }
  const owed = balances.get(input.vendorId)?.owed ?? 0;
  if (amount > owed) {
    return {
      ok: false,
      message:
        owed > 0
          ? `That's more than the kitchen is owed (₦${owed.toLocaleString("en-NG")}).`
          : "This kitchen isn't owed anything right now.",
    };
  }

  const { error } = await admin.from("kitchen_payouts").insert({
    vendor_id: input.vendorId,
    amount,
    paid_on: input.paidOn,
    bank_reference: input.reference,
    note: input.note || null,
    recorded_by: adminId,
  });
  if (error) throw error;

  await recordAdminAudit({
    adminUserId: adminId,
    action: "payout_recorded",
    targetUserId: input.vendorId,
    notes: input.note || null,
    metadata: { amount, paid_on: input.paidOn, bank_reference: input.reference },
  });
  return { ok: true, amount };
}
