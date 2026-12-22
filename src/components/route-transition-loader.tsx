"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/ds/wordmark";

const LOADER_TIMEOUT_MS = 8000;

export function RouteTransitionLoader() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);
  const pathnameRef = useRef(pathname);
  const loadingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function clearLoader() {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      loadingRef.current = false;
      setIsLoading(false);
    }

    function showLoader() {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      loadingRef.current = true;
      setIsLoading(true);
      timeoutRef.current = setTimeout(clearLoader, LOADER_TIMEOUT_MS);
    }

    function handleClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a");
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        !anchor.hasAttribute("href") ||
        anchor.hasAttribute("download") ||
        anchor.hasAttribute("data-route-loader-ignore")
      ) {
        return;
      }

      if (anchor.target && anchor.target !== "_self") return;

      const url = new URL(anchor.href);
      if (
        url.origin !== window.location.origin ||
        url.pathname.startsWith("/api/") ||
        url.pathname === pathnameRef.current
      ) {
        return;
      }

      showLoader();
    }

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (pathname === pathnameRef.current) return;

    pathnameRef.current = pathname;
    if (!loadingRef.current) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    loadingRef.current = false;
    setIsLoading(false);
  }, [pathname]);

  return (
    <div
      aria-hidden={!isLoading}
      className={cn(
        "fixed inset-0 z-[200] flex items-center justify-center bg-canvas/95 px-6 backdrop-blur-sm transition-opacity duration-150",
        isLoading ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading page"
        className="flex items-center justify-center"
      >
        <Wordmark className="route-logo-blink" />
      </div>
    </div>
  );
}
