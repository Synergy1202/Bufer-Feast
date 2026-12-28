
export type DeliveryLocation = {
  address: string;
  latitude: number;
  longitude: number;
  placeId: string;
};

const STORAGE_KEY = "bufer-feast:delivery-location";
const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},?\s*/i;

// Google can return a Plus Code or raw coordinates instead of a street address.
// Keep the pin separately, and never present those codes as a delivery address.
export function readableLocationAddress(value: string): string {
  const address = value.trim().replace(PLUS_CODE, "").trim();
  return address.toLocaleLowerCase() !== address.toLocaleUpperCase() ? address : "";
}

function isValid(value: unknown): value is DeliveryLocation {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.address === "string" &&
    typeof v.latitude === "number" &&
    typeof v.longitude === "number" &&
    Math.abs(v.latitude) <= 90 &&
    Math.abs(v.longitude) <= 180 &&
    typeof v.placeId === "string"
  );
}

export function readDeliveryLocation(): DeliveryLocation | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValid(parsed)) return null;
    const address = readableLocationAddress(parsed.address);
    return address ? { ...parsed, address } : null;
  } catch {
    return null;
  }
}

export function saveDeliveryLocation(location: DeliveryLocation) {
  try {
    const address = readableLocationAddress(location.address);
    if (address) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...location, address }));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
  }
}

export function clearDeliveryLocation() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}
