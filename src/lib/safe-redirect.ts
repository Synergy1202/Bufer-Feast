// Where to send someone after they sign in or verify their account. The value
// comes from the URL, so only paths on this site are accepted: anything else
// (another site, "//host", "/\host", control characters) falls back.

const BASE = "http://bufer-feast.invalid";

export function safeNextPath(value: unknown, fallback = "/") {
  if (typeof value !== "string") return fallback;
  const path = value.trim();
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.startsWith("/\\") ||
    // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters is the point.
    /[\u0000-\u001f\u007f]/.test(path)
  ) {
    return fallback;
  }
  try {
    const url = new URL(path, BASE);
    if (url.origin !== BASE) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Cookie that carries the return path through a Google sign-in round trip. */
export const NEXT_PATH_COOKIE = "bufer-feast-next";
