import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { DEMO_COOKIE, isDemoMode } from "@/lib/demo/mode";
import { isApprovedVendorStatus } from "@/lib/vendor-status";

const COOKIE_NAME = "jie_bulk_order-customer-auth";

function isProtectedRoute(pathname: string) {
  return (
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/vendor") ||
    pathname.startsWith("/admin")
  );
}

// Sign-in and account-creation pages that signed-in users are sent away from.
// /signup (vendor applications) isn't one: the page itself tells a signed-in
// customer what to do, and sends vendors to their dashboard.
function isAuthPage(pathname: string) {
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")
  );
}

/**
 * Demo mode (src/lib/demo): same rules as below, but the account comes from
 * the demo cookie and its role from the demo data, via /api/demo/account.
 */
async function demoMiddleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  const next = NextResponse.next({ request: { headers: requestHeaders } });
  const goTo = (path: string, keepDestination = false) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    if (keepDestination) {
      target.searchParams.set("redirect", `${pathname}${request.nextUrl.search}`);
    }
    return NextResponse.redirect(target);
  };

  const accountId = request.cookies.get(DEMO_COOKIE)?.value;
  let account: { role: string | null; status: string | null } | null = null;
  if (accountId) {
    const lookup = new URL("/api/demo/account", request.url);
    lookup.searchParams.set("id", accountId);
    const answer = await fetch(lookup, { cache: "no-store" }).catch(() => null);
    account = answer?.ok ? await answer.json() : null;
  }

  if (!account && isProtectedRoute(pathname)) return goTo("/login", true);
  if (account && isAuthPage(pathname) && !pathname.startsWith("/login")) {
    return goTo("/");
  }
  if (account && pathname.startsWith("/vendor")) {
    if (account.role !== "vendor") return goTo("/");
    const approved = isApprovedVendorStatus(account.status);
    if (pathname === "/vendor/pending") {
      return approved ? goTo("/vendor/dashboard") : next;
    }
    if (!approved) return goTo("/vendor/pending");
  }
  if (
    account &&
    pathname.startsWith("/admin") &&
    (account.role !== "admin" || account.status !== "active")
  ) {
    return goTo("/");
  }
  return next;
}

export async function middleware(request: NextRequest) {
  if (isDemoMode()) return demoMiddleware(request);

  let response = NextResponse.next({
    request: {
      headers: new Headers(request.headers),
    },
  });

  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookieOptions: {
      name: COOKIE_NAME,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },

    cookies: {
      getAll() {
        return request.cookies.getAll();
      },

      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);

          response.cookies.set(name, value, {
            ...options,
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
          });
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);

requestHeaders.set("x-pathname", pathname);

response = NextResponse.next({
  request: {
    headers: requestHeaders,
  },
});

  if (!user && isProtectedRoute(pathname)) {
    const next = request.nextUrl.clone();
    next.pathname = "/login";
    // Keep the whole destination, including ?vendor= on checkout.
    next.search = "";
    next.searchParams.set(
      "redirect",
      `${pathname}${request.nextUrl.search}`,
    );

    return NextResponse.redirect(next);
  }

  if (user && isAuthPage(pathname)) {
    const next = request.nextUrl.clone();
    next.pathname = "/";

    return NextResponse.redirect(next);
  }

  if (user && pathname.startsWith("/vendor")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "vendor") {
      const next = request.nextUrl.clone();
      next.pathname = "/";
      return NextResponse.redirect(next);
    }

    if (pathname === "/vendor/pending") {
      if (isApprovedVendorStatus(profile.status)) {
        const next = request.nextUrl.clone();
        next.pathname = "/vendor/dashboard";
        return NextResponse.redirect(next);
      }

      return response;
    }

    if (!isApprovedVendorStatus(profile.status)) {
      const next = request.nextUrl.clone();
      next.pathname = "/vendor/pending";
      return NextResponse.redirect(next);
    }
  }

  if (user && pathname.startsWith("/admin")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (
      !profile ||
      profile.role !== "admin" ||
      profile.status !== "active"
    ) {
      const next = request.nextUrl.clone();
      next.pathname = "/";
      return NextResponse.redirect(next);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/checkout/:path*",
    "/account/:path*",
    "/orders/:path*",
    "/vendor/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ],
};