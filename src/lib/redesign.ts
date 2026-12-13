const REDESIGNED_ROUTES = [
  "/",
  "/kitchens",
  "/basket",
  "/login",
  "/register",
  "/verify-email",
  "/checkout",
];
const REDESIGNED_PREFIXES = ["/kitchens/", "/menus/"];

export function isRedesignedRoute(pathname: string) {
  return (
    REDESIGNED_ROUTES.includes(pathname) ||
    REDESIGNED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}
