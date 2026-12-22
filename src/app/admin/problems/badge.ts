import type { OrderProblem } from "@/lib/server/order-problems";

export function problemBadge(problem: Pick<OrderProblem, "status" | "outcome">) {
  if (problem.status === "open") return { status: "Disputed", label: "Open" } as const;
  if (problem.outcome === "refunded") return { status: "Refunded", label: "Resolved · refunded" } as const;
  return { status: "Confirmed", label: "Resolved · no refund" } as const;
}
