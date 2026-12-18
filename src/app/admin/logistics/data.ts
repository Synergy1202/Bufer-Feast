import "server-only";
import type { BadgeStatus } from "@/components/ds/status-badge";
import { adminClient } from "@/lib/server/admin";
import { loadPeople } from "../admin-data";

export type Delivery = {
  id: string;
  vendor_id: string | null;
  status: string | null;
  scheduled_time: string | null;
  delivery_window: string | null;
  delivery_address: string | null;
  delivery_fee: number | null;
  delivery_distance_km: number | null;
  delivery_status: string | null;
  shipbubble_order_id: string | null;
  shipbubble_courier_name: string | null;
  shipbubble_tracking_url: string | null;
};

export type Kitchen = {
  id: string;
  business_name: string | null;
  location: string | null;
  delivery_radius_km: number | null;
  is_open: boolean | null;
};

export type Booking = "booked" | "failed" | "none";

/**
 * Whether the courier was booked. Checkout books Shipbubble as soon as
 * Paystack confirms the payment (src/lib/server/paystack.ts); when that call
 * fails the order is marked 'shipment_pending' and nothing retries it.
 */
export function booking(delivery: Delivery): Booking {
  if (delivery.shipbubble_order_id) return "booked";
  if (delivery.delivery_status === "shipment_pending") return "failed";
  return "none";
}

export const BOOKING_BADGE: Record<Booking, { status: BadgeStatus; label: string }> = {
  booked: { status: "Scheduled", label: "Booked" },
  failed: { status: "Disputed", label: "Booking failed" },
  none: { status: "Not added", label: "Not booked" },
};

/** Still to be delivered: not delivered and not cancelled. */
export function isOpenDelivery(delivery: Delivery) {
  return delivery.status !== "delivered" && delivery.status !== "cancelled";
}

/** Paid orders with their delivery details, and the approved kitchens. */
export async function loadLogistics() {
  const client = adminClient();
  const [ordersResult, kitchensResult] = await Promise.all([
    client
      .from("orders")
      .select(
        "id, vendor_id, status, scheduled_time, delivery_window, delivery_address, delivery_fee, delivery_distance_km, delivery_status, shipbubble_order_id, shipbubble_courier_name, shipbubble_tracking_url",
      )
      .eq("payment_status", "paid")
      .order("scheduled_time", { ascending: true }),
    client
      .from("profiles")
      .select("id, business_name, location, delivery_radius_km, is_open")
      .eq("role", "vendor")
      .eq("status", "active")
      .order("business_name", { ascending: true }),
  ]);
  if (ordersResult.error) throw new Error(`Could not load deliveries: ${ordersResult.error.message}`);
  if (kitchensResult.error) throw new Error(`Could not load kitchens: ${kitchensResult.error.message}`);
  const deliveries = (ordersResult.data ?? []) as Delivery[];
  const kitchens = (kitchensResult.data ?? []) as Kitchen[];
  const people = await loadPeople(deliveries.map((delivery) => delivery.vendor_id));
  return { deliveries, kitchens, people };
}
