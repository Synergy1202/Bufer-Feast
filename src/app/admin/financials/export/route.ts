import { orderReference } from "@/lib/order-status";
import { refundedTotal } from "@/lib/server/refunds";
import { paymentSplit } from "../../admin-data";
import { csvDateTime, csvDownload } from "../../csv";
import { financePeriod, loadPayments, paidAt } from "../data";

export const dynamic = "force-dynamic";

/** Successful payments in the period, one row each, as on /admin/financials. */
export async function GET(request: Request) {
  const period = financePeriod(new URL(request.url).searchParams.get("period") ?? undefined);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  return csvDownload(
    `bufer-feast-payments-${period}-${day}.csv`,
    async () => {
      const { paid, people, refunds } = await loadPayments(period);
      return [
        ["Payment reference", "Order", "Paid at (Lagos)", "Channel", "Kitchen", "Customer", "Customer paid (NGN)", "Refunded (NGN)", "Coupon discount (NGN)", "Food (NGN)", "Delivery (NGN)", "Commission (NGN)", "Kitchen share (NGN)", "Order status"],
        ...paid.map((order) => {
          const split = paymentSplit(order);
          return [
            order.payment_reference,
            orderReference(order.id),
            csvDateTime(paidAt(order)),
            order.payment_channel,
            people.get(order.vendor_id ?? "")?.name,
            people.get(order.user_id ?? "")?.name,
            split.collected,
            refundedTotal(refunds.get(order.id)),
            split.discount,
            split.items,
            split.delivery,
            split.commission,
            split.kitchenShare,
            order.status,
          ];
        }),
      ];
    },
    { report: "payments", period },
  );
}
