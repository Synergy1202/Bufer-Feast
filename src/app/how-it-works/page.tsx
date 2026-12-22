import { ArrowRight, Search, Sliders, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";

export const metadata: Metadata = {
  title: "How it works",
};

const steps = [
  {
    number: "Step 1",
    title: "Find a kitchen",
    description:
      "Browse menus from verified cooks and food businesses that can handle bulk orders.",
    icon: Search,
  },
  {
    number: "Step 2",
    title: "Set your order",
    description:
      "Choose the dishes, headcount, and delivery date that fit your gathering.",
    icon: Sliders,
  },
  {
    number: "Step 3",
    title: "Get your food",
    description:
      "Place the order and the kitchen prepares it for the time you selected.",
    icon: Truck,
  },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 md:gap-10 md:px-6 md:py-12">
        <section
          aria-labelledby="how-it-works-title"
          className="max-w-3xl"
        >
          <p className="type-body-s-strong text-fg-action">How it works</p>
          <h1
            id="how-it-works-title"
            className="type-display-l mt-3 text-fg md:type-display-xl"
          >
            Order bulk food without the back-and-forth.
          </h1>
          <p className="type-body-l mt-4 max-w-2xl text-fg-secondary">
            Bufer Feast brings kitchens, quantities, and delivery details into
            one place so you can plan food for a group with confidence.
          </p>
        </section>

        <section aria-label="Ordering steps" className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.title} className="flex flex-col gap-4 md:p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex size-12 items-center justify-center rounded-control bg-action-subtle text-fg-action">
                    <Icon size={22} aria-hidden />
                  </div>
                  <p className="type-body-s-strong text-fg-tertiary">
                    {step.number}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <h2 className="type-heading-m text-fg">{step.title}</h2>
                  <p className="type-body-m text-fg-secondary">
                    {step.description}
                  </p>
                </div>
              </Card>
            );
          })}
        </section>

        <section className="rounded-panel border border-line bg-surface p-6 md:flex md:items-center md:justify-between md:gap-6 md:p-8">
          <div className="flex flex-col gap-2">
            <h2 className="type-heading-m text-fg">Ready to order?</h2>
            <p className="type-body-m text-fg-secondary">
              Start with a kitchen near you and build an order that fits your
              headcount.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4 md:mt-0 md:shrink-0">
            <Link href="/kitchens" className={buttonClasses({ size: "m" })}>
              Browse kitchens
              <ArrowRight size={16} aria-hidden />
            </Link>
            <Link
              href="/support"
              className={buttonClasses({ variant: "secondary", size: "m" })}
            >
              Contact support
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
