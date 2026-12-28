import { orderReference } from "@/lib/order-status";
import { deliveryArea } from "../../admin-data";
import { csvDateTime, csvDownload } from "../../csv";
import { loadReport, reportPeriod } from "../data";

export const dynamic = "force-dynamic";

/** Paid orders placed in the period, one row each, as counted on /admin/reports. */
export async function GET(request: Request) {
  const period = reportPeriod(new URL(request.url).searchParams.get("period") ?? undefined);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  return csvDownload(
    `bufer-feast-orders-${period}-${day}.csv`,
    async () => {
      const { orders, cancelled, people } = await loadReport(period);
      return [
        ["Order", "Placed (Lagos)", "Delivery (Lagos)", "Window", "Kitchen", "Customer", "Area", "Guests", "Dishes", "Food (NGN)", "Delivery (NGN)", "Coupon discount (NGN)", "Status"],
        ...[...orders, ...cancelled]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .map((order) => [
            orderReference(order.id),
            csvDateTime(order.created_at),
            csvDateTime(order.scheduled_time),
            order.delivery_window,
            people.get(order.vendor_id ?? "")?.name,
            people.get(order.user_id ?? "")?.name,
            deliveryArea(order.delivery_address),
            order.headcount,
            (order.order_items ?? [])
              .map((item) => `${item.dish_name} × ${item.headcount}`)
              .join("; "),
            Number(order.total_price ?? 0),
            Number(order.delivery_fee ?? 0),
            Number(order.coupon_discount ?? 0),
            order.status,
          ]),
      ];
    },
    { report: "orders", period },
  );
}
