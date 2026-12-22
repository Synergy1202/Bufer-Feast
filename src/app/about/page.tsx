import { ArrowRight, Mail, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";

export const metadata: Metadata = { title: "About Bufer Feast" };

const values = [
  {
    title: "Trust comes first.",
    description: "Good food and honest dealing build lasting customers.",
  },
  {
    title: "Cooks deserve fair treatment.",
    description: "Their skill is the heart of every celebration.",
  },
  {
    title: "Clear beats complicated.",
    description: "Prices, dates, and terms should be easy to understand.",
  },
  {
    title: "Every table matters.",
    description: "Whether you are feeding 10 people or 100.",
  },
];

const supportLinks = [
  {
    href: "https://wa.me/2349131246555",
    label: "WhatsApp",
    detail: "+234 913 124 6555",
    icon: MessageCircle,
    external: true,
  },
  {
    href: "mailto:buferfeast@gmail.com",
    label: "Email",
    detail: "buferfeast@gmail.com",
    icon: Mail,
    external: false,
  },
];

export default function About() {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-6 md:gap-8 md:px-6 md:py-12">
        <section
          aria-labelledby="about-title"
          className="grid overflow-hidden rounded-panel border border-line bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]"
        >
          <div className="flex flex-col items-start gap-4 p-6 md:gap-5 md:p-10">
            <p className="type-body-s-strong text-fg-action">About Bufer Feast</p>
            <h1
              id="about-title"
              className="type-display-l max-w-2xl text-fg md:type-display-xl"
            >
              Food for every table.
            </h1>
            <p className="type-body-l max-w-2xl text-fg-secondary">
              Bufer Feast connects people who need food in bulk with cooks who
              prepare it well. Whether it is a personal meal, wedding, naming
              ceremony, birthday, funeral, office lunch, or family gathering, we
              help you find the right cook, place your order, and get your food
              on the day you need it.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/kitchens"
                className={buttonClasses({ size: "m" })}
              >
                Find food
                <ArrowRight size={16} aria-hidden />
              </Link>
              <Link
                href="/signup"
                className={buttonClasses({ variant: "secondary", size: "m" })}
              >
                Join as a cook
              </Link>
            </div>
          </div>
          <div className="relative min-h-[260px] border-t border-line bg-quiet lg:min-h-full lg:border-t-0 lg:border-l">
            <Image
              src="/assets/hero.webp"
              alt="A spread of freshly prepared food for a gathering"
              fill
              sizes="(max-width: 1024px) 100vw, 420px"
              className="object-cover"
            />
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <Card className="md:p-6">
            <h2 className="type-heading-m text-fg">Why we exist</h2>
            <p className="type-body-m mt-3 text-fg-secondary">
              Ordering food for a crowd should not be a gamble. Buyers should not
              have to depend on scattered chats, uncertain referrals, or deposits
              to people they barely know. Talented cooks also deserve a way to
              reach more customers without spending all their time chasing
              payments. Bufer Feast is designed to help both sides.
            </p>
          </Card>
          <Card className="md:p-6">
            <h2 className="type-heading-m text-fg">How it works</h2>
            <p className="type-body-m mt-3 text-fg-secondary">
              Buyers browse cooks by category, choose a quantity and date, and
              order in one place. Cooks receive organized orders and can serve
              customers beyond their own circle. We aim to protect both sides of
              every order.
            </p>
            <Link
              href="/how-it-works"
              className="focus-ring type-body-s-strong mt-4 inline-flex items-center gap-1 rounded-control text-fg-action hover:underline"
            >
              See the full guide
              <ArrowRight size={16} aria-hidden />
            </Link>
          </Card>
        </div>

        <section aria-labelledby="beliefs-title" className="flex flex-col gap-4">
          <h2 id="beliefs-title" className="type-heading-l text-fg">
            What we believe
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {values.map((value) => (
              <Card key={value.title} className="md:p-5">
                <h3 className="type-body-m-strong text-fg">{value.title}</h3>
                <p className="type-body-s mt-1.5 text-fg-secondary">
                  {value.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="support-title"
          className="rounded-panel border border-line-strong bg-action-subtle p-6 md:p-8"
        >
          <h2 id="support-title" className="type-heading-m text-fg">
            Need help?
          </h2>
          <p className="type-body-m mt-2 text-fg-secondary">
            Our support team is available every day from 8am to 9pm.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {supportLinks.map((link) => {
              const Icon = link.icon;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  className="focus-ring inline-flex min-h-12 items-center gap-3 rounded-control border border-line-strong bg-surface px-4 py-2.5 text-fg hover:bg-quiet"
                >
                  <Icon size={18} className="text-fg-action" aria-hidden />
                  <span className="flex flex-col">
                    <span className="type-body-s-strong">{link.label}</span>
                    <span className="type-body-s text-fg-secondary break-words">
                      {link.detail}
                    </span>
                  </span>
                </a>
              );
            })}
            <Link
              href="/support"
              className={buttonClasses({ variant: "secondary", size: "m", className: "sm:min-h-12" })}
            >
              Contact support
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
