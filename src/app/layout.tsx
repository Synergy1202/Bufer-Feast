import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { DemoBanner } from "@/components/demo-banner";
import GlobalNav from "@/components/GlobalNav";
import { FooterSwitch } from "@/components/site-chrome";
import { CartProvider } from "@/context/cart-context";
import { FloatingSupportButton } from "@/components/FloatingSupportButton";
import { RouteTransitionLoader } from "@/components/route-transition-loader";
import "./globals.css";

const dmSans = localFont({
  src: "../../public/assets/dm-sans.woff2",
  variable: "--font-dm-sans",
  display: "swap",
  weight: "100 1000",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Bufer Feast — Taste the Culture",
    template: "%s | Bufer Feast",
  },
  icons: {
    icon: "/favicon.svg",
  },
  robots: {
    index: false,
    follow: false,
  },
  description:
    "Authentic, home-style bulk meals. Ordered directly from verified kitchens.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerStore = await headers();

  const pathname =
    headerStore.get("x-pathname") || "";

  const isVendorRoute =
    pathname === "/vendor" ||
    pathname.startsWith("/vendor/");

  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  const isPortalRoute =
    isVendorRoute || isAdminRoute;

  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${poppins.variable}`}
      data-scroll-behavior="smooth"
    >
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes
          to <body> before React hydrates. This only ignores attribute differences
          on <body> itself, not on anything inside it. */}
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-canvas text-fg antialiased"
      >
        <CartProvider>
          <a
            href="#main-content"
            className="focus-ring sr-only absolute left-4 top-4 z-50 rounded-control bg-action p-2 text-fg-inverse focus:not-sr-only"
          >
            Skip to content
          </a>

          <DemoBanner />
          <GlobalNav />

          <main
            id="main-content"
            className="flex-grow"
          >
            {children}
          </main>

          <FooterSwitch hideLegacy={isPortalRoute} />

          <FloatingSupportButton />
          <RouteTransitionLoader />
        </CartProvider>
      </body>
    </html>
  );
}
