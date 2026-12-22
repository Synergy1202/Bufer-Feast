import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";

export const metadata: Metadata = {
  title: "About us",
};

const whatWeDo = [
  {
    icon: CalendarDays,
    title: "Show who can deliver on your date",
    body: "Results only include vendors who deliver to your area on your date, with capacity for your guest count.",
  },
  {
    icon: Users,
    title: "Order by guest count",
    body: "Our quantity calculator suggests trays, platters and portions from your headcount. Every suggestion stays editable.",
  },
  {
    icon: ShieldCheck,
    title: "Pay and track with confidence",
    body: "Payments run through a licensed Nigerian payment provider. You see when the vendor accepts, and every step after.",
  },
];

const howItWorks = [
  {
    step: "1",
    title: "Tell us where, when and how many",
    body: "Area, delivery date, number of guests and occasion.",
  },
  {
    step: "2",
    title: "Choose a vendor and quantities",
    body: "Compare menus, prices per unit, lead times and allergens.",
  },
  {
    step: "3",
    title: "Pay — the vendor confirms",
    body: "The vendor accepts within 2 hours, or you get a full refund.",
  },
  {
    step: "4",
    title: "Track it to your door",
    body: "Status updates at every step; live map where the rider's partner supports it.",
  },
];

const trustItems = [
  {
    icon: BadgeCheck,
    title: "Verified vendors",
    body: "We check each vendor's ID, bank account name and kitchen location before they can sell. The Verified badge appears only after that check.",
  },
  {
    icon: Star,
    title: "Honest reviews",
    body: "Only customers with a completed order can leave a review.",
  },
  {
    icon: AlertTriangle,
    title: "Allergen information required",
    body: "Vendors must declare allergens on every item, and you can add allergy notes to every order.",
  },
  {
    icon: Lock,
    title: "Secure payments",
    body: "Card details are handled by our payment provider and never stored by Bufer Feast.",
  },
];

const audiences = [
  {
    title: "Homes",
    photo: "Family Sunday lunch",
    image: "/assets/rice.webp",
    body: "Weekend lunches, family gatherings and busy weeks.",
  },
  {
    title: "Offices",
    photo: "Office lunch trays",
    image: "/assets/soup.webp",
    body: "Team lunches, meetings and corporate events, with company invoices.",
  },
  {
    title: "Events",
    photo: "Party small chops table",
    image: "/assets/fernami-food.jpg",
    body: "Birthdays, weddings, naming ceremonies and celebrations.",
  },
];

export default function About() {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto max-w-[1200px] px-4 py-6 md:px-6 md:py-10">
        <section
          aria-labelledby="about-hero-title"
          className="grid items-center gap-8 rounded-panel bg-sunken px-6 py-8 md:px-10 md:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]"
        >
          <div>
            <StatusBadge status="Demo data" className="h-5 pr-2 pl-1.5" />
            <h1
              id="about-hero-title"
              className="type-display-xl mt-4 max-w-[560px] text-fg"
            >
              Bulk food from trusted local kitchens, scheduled for your day
            </h1>
            <p className="type-body-m mt-4 max-w-[540px] text-fg-secondary">
              Bufer Feast connects homes, offices and event hosts with verified
              caterers, home cooks, restaurants and snack makers. Tell us where,
              when and how many — we show who can deliver, help you order the
              right amount, and keep you updated until the food arrives.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/kitchens" className={buttonClasses({ size: "l" })}>
                Find vendors for your date
              </Link>
              <Link
                href="/signup"
                className={buttonClasses({ variant: "secondary", size: "l" })}
              >
                Become a vendor
              </Link>
            </div>
          </div>
          <div className="relative aspect-[16/9] overflow-hidden rounded-card bg-sunken">
            <Image
              src="/assets/hero.webp"
              alt="Spread of party trays, small chops and drinks on an office table"
              fill
              sizes="(max-width: 1024px) 100vw, 460px"
              className="object-cover"
            />
          </div>
        </section>

        <section
          aria-labelledby="manifesto-title"
          className="mt-6 rounded-panel bg-ink px-6 py-10 md:px-10 md:py-14"
        >
          <h2
            id="manifesto-title"
            className="type-display-l max-w-[720px] text-fg-inverse"
          >
            We don&apos;t cook. Independent vendors do.
          </h2>
          <p className="type-body-m mt-4 max-w-[760px] text-fg-inverse/75">
            Bufer Feast is a marketplace. Vendors prepare and pack every order;
            we handle discovery, ordering, payment and delivery coordination —
            and step in when something goes wrong.
          </p>
        </section>

        <section aria-labelledby="what-we-do-title" className="mt-6 px-2 py-10">
          <h2 id="what-we-do-title" className="type-heading-l mb-6 text-fg">
            What we do
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {whatWeDo.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-5">
                  <div className="mb-3 flex size-9 items-center justify-center rounded-md bg-action-subtle text-action">
                    <Icon size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
                  </div>
                  <h3 className="type-body-m-strong text-fg">{item.title}</h3>
                  <p className="type-body-s mt-1.5 text-fg-secondary">{item.body}</p>
                </Card>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-title"
          className="mt-6 rounded-panel bg-sunken px-6 py-10 md:px-10"
        >
          <h2 id="how-it-works-title" className="type-heading-l mb-6 text-fg">
            How it works
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((item) => (
              <Card key={item.step} className="p-5">
                <div className="type-caption mb-3 flex size-6 items-center justify-center rounded-full bg-ink text-fg-inverse">
                  {item.step}
                </div>
                <h3 className="type-body-m-strong text-fg">{item.title}</h3>
                <p className="type-body-s mt-1.5 text-fg-secondary">{item.body}</p>
              </Card>
            ))}
          </div>
          <p className="type-caption mt-6 text-fg-tertiary">
            Response window and refund timing are provisional (BRD §3). Refunds
            return to your original payment method; timing depends on your bank
            and provider.
          </p>
        </section>

        <section
          aria-labelledby="trust-title"
          className="mt-6 grid items-center gap-8 px-2 py-10 lg:grid-cols-2"
        >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-sunken">
            <Image
              src="/assets/stew.webp"
              alt="Vendor kitchen ? packing sealed trays"
              fill
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-cover"
            />
          </div>
          <div>
            <h2 id="trust-title" className="type-heading-l text-fg">
              How we keep it trustworthy
            </h2>
            <div className="mt-5 flex flex-col gap-4">
              {trustItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3">
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success">
                      <Icon size={14} strokeWidth={2} absoluteStrokeWidth aria-hidden />
                    </div>
                    <div>
                      <h3 className="type-body-s-strong text-fg">{item.title}</h3>
                      <p className="type-body-s text-fg-secondary">{item.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section aria-labelledby="serve-title" className="mt-4 px-2 py-10">
          <h2 id="serve-title" className="type-heading-l mb-6 text-fg">
            Who we serve
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {audiences.map((item) => (
              <div key={item.title}>
                <div className="relative aspect-[16/10] overflow-hidden rounded-card bg-sunken">
                  <Image
                    src={item.image}
                    alt={item.photo}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <h3 className="type-body-m-strong mt-3 text-fg">{item.title}</h3>
                <p className="type-body-s mt-1 text-fg-secondary">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="story-title"
          className="mt-6 grid gap-8 rounded-panel bg-sunken px-6 py-10 md:px-10 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]"
        >
          <div>
            <h2 id="story-title" className="type-heading-l text-fg">
              Our story
            </h2>
            <div className="mt-3">
              <StatusBadge status="Provisional" className="h-5 pr-2 pl-1.5" />
            </div>
          </div>
          <div className="rounded-card border-2 border-dashed border-demo/50 bg-demo-subtle/50 p-5">
            <p className="type-body-m-strong text-demo">
              Placeholder — founder story to be written
            </p>
            <p className="type-body-s mt-2 text-fg-secondary">
              Why Bufer Feast exists, who started it and the problem it solves
              for Lagos hosts and kitchens.
            </p>
            <p className="type-body-s mt-2 text-fg-secondary">
              Keep it to 2–3 short paragraphs and use real facts only; no
              invented numbers, partners or awards.
            </p>
            <p className="type-body-s mt-2 text-fg-secondary">
              Suggested inputs: founding moment · the gap between hosts and good
              local kitchens · the pilot area · what &quot;trusted&quot; means to
              the team.
            </p>
          </div>
        </section>

        <section aria-label="Get started" className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-card bg-action-subtle p-5">
            <div className="flex items-center gap-2">
              <MapPin size={16} className="text-action" aria-hidden />
              <p className="type-body-s-strong text-fg">Starting in Yaba, Lagos</p>
            </div>
            <p className="type-body-s mt-2 text-fg-secondary">
              We&apos;re piloting in one area first and adding more as vendors and
              riders join.
            </p>
            <div className="mt-3">
              <StatusBadge status="Decision needed" className="h-5 pr-2 pl-1.5" />
            </div>
          </div>
          <div className="rounded-card bg-ink p-5">
            <h2 className="type-heading-s text-fg-inverse">Cook for Lagos</h2>
            <p className="type-body-s mt-2 text-fg-inverse/75">
              Caterers, home cooks, restaurants, small chops makers and drink
              suppliers: list your menu, set your capacity and get paid through
              the platform.
            </p>
            <div className="mt-4">
              <Link href="/signup" className={buttonClasses({ size: "m" })}>
                Become a vendor
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
