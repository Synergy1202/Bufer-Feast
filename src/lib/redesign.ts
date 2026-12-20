const REDESIGNED_ROUTES = [
  "/",
  "/kitchens",
  "/basket",
  "/login",
  "/register",
  "/verify-email",
  "/checkout",
  "/orders",
  "/account",
  "/support",
  "/about",
  "/how-it-works",
  "/signup",
];
const REDESIGNED_PREFIXES = [
  "/kitchens/",
  "/menus/",
  "/orders/",
  "/account/",
  "/signup/",
];

export function isRedesignedRoute(pathname: string) {
  return (
    REDESIGNED_ROUTES.includes(pathname) ||
    REDESIGNED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}
