import {
  Calendar,
  ExternalLink,
  Flag,
  MapPin,
  MessageCircle,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CustomerPage } from "@/components/customer-page";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { StatusBadge } from "@/components/ds/status-badge";
import { Timeline, TimelineStep } from "@/components/ds/timeline";
import { naira, servingsLabel } from "@/lib/menu-rules";
import {
  dateTime,
  deliveryDate,
  deliveryWhen,
  isCancelled,
  isDelivered,
  ORDER_FLOW,
  orderBadge,
  orderReference,
  STEP_TITLES,
  stepStates,
  whatsappLink,
} from "@/lib/order-status";
import { problemKindName } from "@/lib/server/order-problems";
import { refundDay, refundedTotal } from "@/lib/server/refunds";
import { foodTotal, loadCustomerOrder } from "../load-orders";
import { PaymentWaiting } from "./payment-waiting";
import { ReviewForm, StarRating } from "./review-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order status",
  robots: { index: false, follow: false },
};

const icon = { size: 16, strokeWidth: 2, absoluteStrokeWidth: true } as const;

const STEP_DETAILS: Partial<Record<(typeof ORDER_FLOW)[number], string>> = {
  confirmed: "The kitchen has accepted your order",
  out_for_delivery: "On the way to you",
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const result = await loadCustomerOrder(id);

  if (!result) {
    return (
      <CustomerPage
        title="Order not found"
        back={{ href: "/orders", label: "My orders" }}
      >
        <p className="type-body-m text-fg-secondary">
          This order doesn't exist, or it belongs to another account.
        </p>
      </CustomerPage>
    );
  }

  const { order, kitchenName, review, refunds, problems } = result;
  const openProblem = problems.some((problem) => problem.status === "open");
  const reference = orderReference(order.id);
  const paid = order.payment_status === "paid";
  const cancelled = isCancelled(order.status);
  const delivered = isDelivered(order.status);
  const pickup = order.delivery_provider === "pickup";
  const badge = orderBadge(order.status, order.payment_status, pickup);
  const when = deliveryWhen(order.scheduled_time, order.delivery_window);
  const food = foodTotal(order);
  const deliveryFee = Number(order.delivery_fee || 0);
  const discount = Number(order.coupon_discount || 0);
  const total = food + deliveryFee - discount;
  const paidAt = dateTime(order.payment_paid_at);
  const refunded = refundedTotal(refunds);
  const refundedInFull = refunded > 0 && refunded >= total;
  const lastRefund = refunds.at(-1);
  const payment = typeof query.payment === "string" ? query.payment : "";
  const retryHref = `/api/payments/initialize?order_id=${encodeURIComponent(order.id)}`;
  const supportHref = whatsappLink(
    `Hello Bufer Feast, I need help with order ${reference}.`,
  );

  let state: ReactNode;

  if (cancelled) {
    // C15: refunds are sent in Paystack and recorded by an admin.
    const date = deliveryDate(order.scheduled_time);
    const search = new URLSearchParams();
    if (date) search.set("date", date);
    if (order.headcount) search.set("guests", String(order.headcount));
    state = (
      <>
        <Alert tone="danger" title="This order was cancelled" role="status">
          {!paid
            ? "Nothing will be prepared, and this order wasn't paid."
            : refundedInFull && lastRefund
              ? `Nothing will be prepared. We sent your refund of ${naira.format(refunded)} on ${refundDay(lastRefund.refunded_on)}. It can take a few working days to show in your account.`
              : refunded > 0
                ? `Nothing will be prepared. We've refunded ${naira.format(refunded)} of ${naira.format(total)} so far. Contact support about the rest.`
                : "Nothing will be prepared. Refunds aren't automatic yet: contact support with your order reference about getting your money back."}
        </Alert>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href={`/kitchens${search.size ? `?${search}` : ""}`}
            className={buttonClasses({ className: "w-full sm:w-auto" })}
          >
            Find another kitchen
          </Link>
          {paid && !refundedInFull && (
            <a
              href={whatsappLink(
                `Hello Bufer Feast, order ${reference} was cancelled. I'd like a refund.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({
                variant: "secondary",
                className: "w-full sm:w-auto",
              })}
            >
              Ask about a refund
            </a>
          )}
        </div>
      </>
    );
  } else if (!paid) {
    if (order.payment_status === "pending" && !payment) {
      // C10b
      state = (
        <PaymentWaiting retryHref={retryHref} supportHref={supportHref} />
      );
    } else {
      // C10c, or a payment that never started.
      const failed = payment === "failed" || payment === "not-confirmed";
      const startFailed = payment === "start-failed";
      state = (
        <>
          <Alert
            tone={failed || startFailed ? "danger" : "warning"}
            title={
              startFailed
                ? "We couldn't open the payment page"
                : failed
                  ? "Payment not completed"
                  : "Not paid yet"
            }
            role={failed || startFailed ? "alert" : "status"}
          >
            {startFailed
              ? "Something went wrong before you reached Paystack, so nothing was charged. Your order details are saved."
              : failed
                ? "Paystack didn't confirm this payment. Your order details are saved."
                : "Your order is saved but hasn't been paid for yet."}
          </Alert>
          {failed && (
            <Alert tone="info" title="Seeing a debit from your bank?">
              Don't pay again. Contact support with your order reference so we
              can check with Paystack before you retry.
            </Alert>
          )}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <a
              href={retryHref}
              className={buttonClasses({ className: "w-full sm:w-auto" })}
            >
              {failed || startFailed ? "Try again" : "Pay now"} ·{" "}
              {naira.format(total)}
            </a>
            <a
              href={supportHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({
                variant: "secondary",
                className: "w-full sm:w-auto",
              })}
            >
              Contact support
            </a>
          </div>
        </>
      );
    }
  } else if (delivered) {
    // C14 and C14b. There is no "confirm receipt" step in the backend.
    state = (
      <>
        {query.reviewed === "true" ? (
          <Alert tone="success" title="Thanks for your review" role="status">
            It helps other customers choose a kitchen.
          </Alert>
        ) : (
          <Alert tone="success" title={pickup ? "Collected" : "Delivered"} role="status">
            Enjoy your meal. Let others know how {kitchenName} did.
          </Alert>
        )}
        {review ? (
          <Card className="flex flex-col gap-2">
            <h2 className="type-heading-s text-fg">Your review</h2>
            <StarRating
              value={review.kitchen_rating}
              label="Kitchen and service"
            />
            <StarRating value={review.food_rating} label="Food" />
            {review.comment && (
              <p className="type-body-m text-fg">{review.comment}</p>
            )}
          </Card>
        ) : (
          <ReviewForm orderId={order.id} kitchenName={kitchenName} />
        )}
      </>
    );
  } else {
    // C11, C12 and C13.
    const states = stepStates(order.status);
    const tracking =
      order.status === "out_for_delivery" && order.shipbubble_tracking_url;
    state = (
      <>
        {order.status === "pending" || order.status === "" ? (
          <Alert tone="info" title={`Waiting for ${kitchenName} to confirm`}>
            You've paid. Kitchens confirm each order before they start cooking,
            and this page updates when they do.
          </Alert>
        ) : null}
        {payment === "success" && order.status === "pending" && (
          <p role="status" className="sr-only">
            Payment received.
          </p>
        )}
        <Card className="flex flex-col gap-3">
          <h2 className="type-heading-s text-fg">Progress</h2>
          <Timeline label="Order progress">
            <TimelineStep
              state="done"
              title="Payment received"
              detail={paidAt ?? undefined}
            />
            {ORDER_FLOW.map((step, index) => pickup && step === "out_for_delivery" ? null : (
              <TimelineStep
                key={step}
                state={states[index]}
                title={pickup && step === "ready" ? "Ready for pickup" : pickup && step === "delivered" ? "Collected" : STEP_TITLES[step]}
                detail={
                  states[index] === "current" && step === "confirmed"
                    ? "Waiting for the kitchen"
                    : STEP_DETAILS[step]
                }
                last={index === ORDER_FLOW.length - 1}
              />
            ))}
          </Timeline>
          {tracking ? (
            <a
              href={tracking}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({
                variant: "secondary",
                className: "w-full sm:w-auto sm:self-start",
              })}
            >
              Track with the courier
              <ExternalLink {...icon} aria-hidden />
            </a>
          ) : pickup ? (
            <p className="type-body-s text-fg-secondary">Collect your order at the kitchen once it is ready.</p>
          ) : (
            <p className="type-body-s text-fg-secondary">
              Live tracking isn't available yet. This page shows each step as
              the kitchen updates it.
            </p>
          )}
        </Card>
      </>
    );
  }

  return (
    <CustomerPage
      title="Order status"
      back={{ href: "/orders", label: "My orders" }}
    >
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="type-body-s text-fg-secondary">{reference}</span>
          <StatusBadge status={badge.status} label={badge.label} />
        </div>
        <h2 className="type-heading-m text-fg">{kitchenName}</h2>
        {when && (
          <Detail icon={<Calendar {...icon} aria-hidden />}>{when}</Detail>
        )}
        {order.headcount ? (
          <Detail icon={<Users {...icon} aria-hidden />}>
            {servingsLabel(order.headcount)}
          </Detail>
        ) : null}
        {pickup ? (
          <Detail icon={<MapPin {...icon} aria-hidden />}>
            Pickup · {paid ? order.delivery_address || "Contact support for your collection address." : "Collection address available after payment."}
          </Detail>
        ) : order.delivery_address && (
          <Detail icon={<MapPin {...icon} aria-hidden />}>
            {order.delivery_address}
          </Detail>
        )}
      </Card>

      {query.reported === "true" && (
        <Alert tone="success" title="Thanks, we've got your report" role="status">
          The Bufer Feast team will look into it and may contact you. The
          outcome will show here.
        </Alert>
      )}

      {state}

      <Card className="flex flex-col gap-2">
        <h2 className="type-heading-s text-fg">
          {paid ? "Receipt" : "Order summary"}
        </h2>
        <ul className="flex flex-col gap-1.5">
          {(order.order_items ?? []).map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3"
            >
              <span className="type-body-s text-fg-secondary">
                {item.headcount ? `${servingsLabel(item.headcount)} × ` : ""}
                {item.dish_name ?? "Dish"}
              </span>
              <span className="type-body-s-strong whitespace-nowrap text-fg">
                {naira.format(Number(item.total_price || 0))}
              </span>
            </li>
          ))}
        </ul>
        <FeeList className="mt-1 border-line border-t pt-2">
          <FeeRow label="Food" amount={naira.format(food)} />
           {discount > 0 && <FeeRow label={`Coupon (${order.coupon_code})`} amount={`−${naira.format(discount)}`} />}
          <FeeRow
            label={pickup ? "Pickup" : "Delivery"}
            amount={pickup ? "Free" : deliveryFee > 0 ? naira.format(deliveryFee) : "Not quoted"}
          />
          <FeeRow
            type="total"
            label={paid ? "Total paid" : "Total"}
            amount={naira.format(total)}
          />
          {paidAt && <FeeRow type="muted" label="Paid" amount={paidAt} />}
          {refunds.map((refund) => (
            <FeeRow
              key={refund.id}
              type="muted"
              label={`Refunded ${refundDay(refund.refunded_on)}`}
              amount={`−${naira.format(refund.amount)}`}
            />
          ))}
        </FeeList>
      </Card>

      {problems.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h2 className="type-heading-s text-fg">
            {problems.length === 1 ? "Your report" : "Your reports"}
          </h2>
          <ul className="flex flex-col divide-y divide-line">
            {problems.map((problem) => (
              <li key={problem.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-body-s-strong text-fg">
                    {problemKindName(problem.kind)} · {dateTime(problem.created_at)}
                  </span>
                  {problem.status === "open" ? (
                    <StatusBadge status="Pending review" label="Being looked into" />
                  ) : problem.outcome === "refunded" ? (
                    <StatusBadge status="Refunded" label="Resolved · refunded" />
                  ) : (
                    <StatusBadge status="Confirmed" label="Resolved" />
                  )}
                </div>
                {problem.affected_dishes?.length ? (
                  <p className="type-body-s text-fg-secondary">{problem.affected_dishes.join(", ")}</p>
                ) : null}
                <p className="type-body-s whitespace-pre-line text-fg-secondary">{problem.details}</p>
                {problem.status === "resolved" && problem.resolution_note && (
                  <p className="type-body-s rounded-control bg-quiet p-3 text-fg">
                    <span className="type-body-s-strong">From Bufer Feast: </span>
                    {problem.resolution_note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(order.allergies || order.special_instructions) && (
        <Card className="flex flex-col gap-1.5">
          <h2 className="type-body-s-strong text-fg">Notes for the kitchen</h2>
          {order.allergies && (
            <p className="type-body-s text-fg-secondary">
              <span className="text-fg">Allergies:</span> {order.allergies}
            </p>
          )}
          {order.special_instructions && (
            <p className="type-body-s whitespace-pre-line text-fg-secondary">
              {order.special_instructions}
            </p>
          )}
        </Card>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row">
        {paid && !cancelled && !openProblem && (
          <Link
            href={`/orders/${order.id}/report`}
            className={buttonClasses({
              variant: "secondary",
              className: "w-full sm:w-auto",
            })}
          >
            <Flag {...icon} aria-hidden />
            Report a problem
          </Link>
        )}
        <a
          href={supportHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({
            variant: "ghost",
            className: "w-full sm:w-auto",
          })}
        >
          <MessageCircle {...icon} aria-hidden />
          Contact support on WhatsApp
        </a>
      </div>
    </CustomerPage>
  );
}

function Detail({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="type-body-s flex items-start gap-2 text-fg-secondary">
      <span className="mt-px flex shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
