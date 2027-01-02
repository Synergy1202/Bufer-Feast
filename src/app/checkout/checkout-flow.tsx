"use client";

import { cn } from "cn";
import {
  Briefcase,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Home,
  Lock,
  MapPin,
  Phone,
  Plus,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Chip } from "@/components/ds/chip";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { fieldBoxClasses } from "@/components/ds/text-field";
import {
  GoogleAddressInput,
  type PickedLocation,
} from "@/components/google-address-input";
import { useCart } from "@/context/cart-context";
import { orderScheduleError, takingOrdersNow, windowForTime } from "@/lib/kitchen-schedule";
import { lagosToday, shortDate } from "@/lib/delivery-plan";
import {
  MAX_NOTE_LENGTH,
  readKitchenNote,
  saveKitchenNote,
} from "@/lib/kitchen-notes";
import { lagosClock, naira, servingsLabel } from "@/lib/menu-rules";
import { stickyActionBarRef } from "@/lib/sticky-action-bar";
import { basketDetails } from "../basket/actions";
import { type Details, lineIssue } from "../basket/basket";
import {
  checkDeliveryArea,
  deleteAddress,
  getCheckoutData,
  type PlaceOrderState,
  placeOrder,
  quoteCoupon,
  saveAddress,
} from "./actions";

type Address = {
  id: string;
  label: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  place_id: string | null;
};

type Account = { addresses: Address[]; phone: string; name: string; welcomeCoupon: boolean };

// The windows checkout accepts (see placeOrderAction). They have no set hours
// or capacity in the backend, so none are shown.
const WINDOWS = [
  { value: "morning", label: "Morning", meta: "Breakfast or brunch" },
  { value: "afternoon", label: "Afternoon", meta: "Lunch" },
  { value: "evening", label: "Evening", meta: "Dinner" },
] as const;


const OCCASIONS = [
  { value: "home", label: "Home" },
  { value: "office", label: "Office" },
  { value: "event", label: "Event" },
] as const;

type Occasion = (typeof OCCASIONS)[number]["value"];

const ADDRESS_LABELS = ["Home", "Office", "Event venue"] as const;

const icon = { size: 16, strokeWidth: 2, absoluteStrokeWidth: true } as const;
const icon22 = { size: 22, strokeWidth: 2, absoluteStrokeWidth: true } as const;

const textAreaClasses =
  "type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]";

function AddressIcon({ label }: { label: string }) {
  const name = label.toLowerCase();
  const Icon = name.includes("home")
    ? Home
    : name.includes("office") || name.includes("work")
      ? Briefcase
      : MapPin;
  return <Icon {...icon22} aria-hidden className="shrink-0 text-fg" />;
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="type-body-s flex items-start gap-1.5 text-danger">
      <TriangleAlert {...icon} aria-hidden className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function windowLabel(value: string) {
  return WINDOWS.find((option) => option.value === value)?.label ?? value;
}

export function CheckoutFlow({ vendorId, initialDate = "" }: { vendorId: string; initialDate?: string }) {
  const { items, ready } = useCart();

  const kitchenIds = useMemo(
    () => [...new Set(items.map((item) => item.vendor_id))],
    [items],
  );
  // One kitchen per order. Without ?vendor= that only works if the cart holds
  // a single kitchen's dishes.
  const activeVendor =
    vendorId || (kitchenIds.length === 1 ? kitchenIds[0] : "");
  const lines = useMemo(
    () => items.filter((item) => item.vendor_id === activeVendor),
    [items, activeVendor],
  );

  const [step, setStep] = useState<"delivery" | "review">("delivery");
  const [method, setMethod] = useState<"delivery" | "pickup">("delivery");
  const pickup = method === "pickup";
  const [couponCode, setCouponCode] = useState("");
  const [couponQuote, setCouponQuote] = useState<{code:string;subtotal:number;discount:number} | null>(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Adding an address.
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState<string>("Home");
  const [newAddress, setNewAddress] = useState("");
  const [newLocation, setNewLocation] = useState<PickedLocation | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState("");

  // Saved addresses and phone. undefined while loading, null if it failed.
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [selectedId, setSelectedId] = useState("");

  const loadAccount = useCallback(async (selectAddress?: string) => {
    try {
      const data = await getCheckoutData();
      const list = (data.addresses ?? []) as Address[];
      setAccount({
        addresses: list,
        phone: data.profile?.phone ?? "",
        name: data.profile?.full_name ?? "",
        welcomeCoupon: data.welcomeCoupon,
      });
      setSelectedId(
        (current) =>
          (selectAddress &&
            list.find((address) => address.address === selectAddress)?.id) ||
          (list.some((address) => address.id === current)
            ? current
            : (list[0]?.id ?? "")),
      );
      if (list.length === 0) setAdding(true);
    } catch {
      setAccount(null);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const selected = account?.addresses.find(
    (address) => address.id === selectedId,
  );
  const selectedHasPin = Boolean(selected && selected.latitude !== null);

  // Whether the kitchen delivers to the chosen address.
  const [area, setArea] = useState<{
    addressId: string;
    distanceKm: number;
    delivers: boolean;
  } | null>(null);

  useEffect(() => {
    if (pickup || !selectedId || !selectedHasPin || !activeVendor) return;
    let cancelled = false;
    checkDeliveryArea(selectedId, activeVendor)
      .then((result) => {
        if (!cancelled && result) setArea({ addressId: selectedId, ...result });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedId, selectedHasPin, activeVendor, pickup]);

  const currentArea = area?.addressId === selectedId ? area : null;
  const tooFar = currentArea?.delivers === false;

  async function addAddress() {
    const text = (newLocation?.address ?? newAddress).trim();
    if (!text) {
      setAddressError("Search for the address, then pick it from the list.");
      return;
    }
    setSavingAddress(true);
    setAddressError("");
    const data = new FormData();
    data.set("label", newLabel);
    data.set("address", text);
    if (newLocation) {
      data.set("address_latitude", String(newLocation.latitude));
      data.set("address_longitude", String(newLocation.longitude));
      data.set("address_place_id", newLocation.placeId);
    }
    try {
      await saveAddress(data);
      setAdding(false);
      setNewAddress("");
      setNewLocation(null);
      setNewLabel("Home");
      await loadAccount(text);
    } catch {
      setAddressError("We couldn't save that address. Please try again.");
    } finally {
      setSavingAddress(false);
    }
  }

  async function removeAddress(address: Address) {
    if (!window.confirm(`Remove the address "${address.label}"?`)) return;
    try {
      await deleteAddress(address.id);
      await loadAccount();
    } catch {
      setAddressError("We couldn't remove that address. Please try again.");
    }
  }

  // When and what for.
  const [today, setToday] = useState("");
  const [date, setDate] = useState(initialDate);
  const [exactTime, setExactTime] = useState("");
  const deliveryWindow = windowForTime(exactTime);
  const [occasion, setOccasion] = useState<Occasion>("home");

  // Notes for the kitchen. Instructions start from what was written in the cart.
  const [allergies, setAllergies] = useState("");
  const [instructions, setInstructions] = useState("");

  useEffect(() => {
    setToday(lagosToday());
  }, []);

  useEffect(() => {
    if (activeVendor) setInstructions(readKitchenNote(activeVendor));
  }, [activeVendor]);

  const [problems, setProblems] = useState<
    Partial<Record<"address" | "date" | "window", string>>
  >({});

  // Current prices and limits, so the review shows what will be charged.
  const menuKey = useMemo(
    () => [...new Set(lines.map((line) => line.menu_id))].sort().join(","),
    [lines],
  );
  const [details, setDetails] = useState<Details | null | undefined>(undefined);
  const [clock, setClock] = useState<string | null>(null);

  useEffect(() => {
    if (!menuKey) return;
    let cancelled = false;
    basketDetails(menuKey.split(",")).then((result) => {
      if (cancelled) return;
      setDetails(
        result && {
          menus: new Map(result.menus.map((menu) => [menu.id, menu])),
          kitchens: new Map(
            result.kitchens.map((kitchen) => [kitchen.id, kitchen]),
          ),
        },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [menuKey]);

  const priced = lines.map((line) => {
    const menu = details?.menus.get(line.menu_id);
    return {
      line,
      price: menu ? menu.price_per_serving * line.headcount : line.totalPrice,
      issue: lineIssue(line, menu, details, date && today && date > today ? null : clock),
    };
  });
  const subtotal = priced.reduce((sum, item) => sum + item.price, 0);
  const couponDiscount = couponQuote?.code === couponCode.trim().toUpperCase() && couponQuote.subtotal === subtotal ? couponQuote.discount : 0;
  async function applyCoupon() {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setCheckingCoupon(true); setCouponMessage(""); setCouponQuote(null);
    try {
      const result = await quoteCoupon(code, subtotal);
      if (result.ok) { setCouponQuote({code,subtotal,discount:result.discount}); setCouponMessage("Coupon checked. Your final discount is confirmed when you place the order."); }
      else setCouponMessage(result.message);
    } catch { setCouponMessage("Could not check the coupon. Try again."); }
    finally { setCheckingCoupon(false); }
  }
  const servings = lines.reduce((sum, line) => sum + line.headcount, 0);
  const kitchen = details?.kitchens.get(activeVendor);
  const kitchenName = kitchen?.name ?? lines[0]?.vendorName ?? "Kitchen";
  const kitchenClosed = kitchen ? !takingOrdersNow(kitchen.isOpen, kitchen.openingHours) : Boolean(details);
  const needsCartFix =
    kitchenClosed || priced.some((item) => item.issue !== null);

  const [orderState, orderAction, placing] = useActionState<
    PlaceOrderState,
    FormData
  >(placeOrder, { error: "" });

  function goToReview() {
    const found: typeof problems = {};
    if (!pickup && !selected)
      found.address = "Choose where to deliver, or add an address.";
    else if (!pickup && tooFar)
      found.address =
        "This kitchen doesn't deliver to this address. Choose another address.";
    if (!date) found.date = "Choose an order date.";
    else if (today && date < today) found.date = "Choose today or a later date.";
    if (!deliveryWindow) found.window = "Choose a preferred time.";
    else if (!found.date) {
      const problem = orderScheduleError(date, exactTime, kitchen?.openingHours);
      if (problem) found.window = problem;
    }
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) {
      document
        .getElementById(`checkout-${first}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setClock(lagosClock());
    setStep("review");
    window.scrollTo({ top: 0 });
  }

  // Store the exact requested time in Lagos time.
  const scheduledTime = date && exactTime ? `${date}T${exactTime}:00+01:00` : "";

  if (!ready || account === undefined) {
    return (
      <Page title="Checkout" back={{ href: "/basket", label: "Cart" }}>
        <p role="status" className="type-body-m text-fg-secondary">
          Loading your checkout…
        </p>
      </Page>
    );
  }

  if (lines.length === 0) {
    const several = !activeVendor && kitchenIds.length > 1;
    return (
      <Page title="Checkout" back={{ href: "/basket", label: "Cart" }}>
        <Card className="flex flex-col items-start gap-3">
          <p className="type-body-m text-fg">
            {several
              ? "Your cart has dishes from more than one kitchen. Each kitchen is checked out separately."
              : "There's nothing from this kitchen in your cart."}
          </p>
          <Link
            href={several ? "/basket" : "/kitchens"}
            className={buttonClasses({ variant: "secondary" })}
          >
            {several ? "Choose a kitchen in your cart" : "Find food"}
          </Link>
        </Card>
      </Page>
    );
  }

  if (account === null) {
    return (
      <Page title="Checkout" back={{ href: "/basket", label: "Cart" }}>
        <Alert
          tone="danger"
          title="We couldn't load your checkout"
          role="alert"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setAccount(undefined);
                loadAccount();
              }}
            >
              Try again
            </Button>
          }
        >
          Check your connection and try again. Your cart is saved.
        </Alert>
      </Page>
    );
  }

  if (step === "review") {
    return (
      <Page
        title="Review and pay"
        back={{ onClick: () => setStep("delivery"), label: "Order details" }}
      >
        {orderState.error && (
          <Alert
            tone="danger"
            title="We couldn't place your order"
            role="alert"
          >
            {orderState.error}
          </Alert>
        )}

        <Card className="flex flex-col gap-2.5">
          <SummaryRow icon={<MapPin {...icon} aria-hidden />}>
            {pickup ? "Collect from " + kitchenName + " (address shown after payment)" : `${selected?.label} · ${selected?.address}`}
          </SummaryRow>
          <SummaryRow icon={<Calendar {...icon} aria-hidden />}>
            {date && shortDate(date)} · {windowLabel(deliveryWindow)}
            {exactTime && ` · around ${exactTime}`}
          </SummaryRow>
          <SummaryRow icon={<Users {...icon} aria-hidden />}>
            {servingsLabel(servings)} ·{" "}
            {OCCASIONS.find((option) => option.value === occasion)?.label}
          </SummaryRow>
          <SummaryRow icon={<Phone {...icon} aria-hidden />}>
            {pickup ? "Contact: " : "The rider will call "}{account.phone}
          </SummaryRow>
        </Card>

        <Card className="flex flex-col gap-2">
          <h2 className="type-heading-s text-fg">{kitchenName}</h2>
          <ul className="flex flex-col gap-1.5">
            {priced.map(({ line, price, issue }) => (
              <li key={line.id} className="flex flex-col gap-0.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="type-body-s text-fg-secondary">
                    {servingsLabel(line.headcount)} × {line.dishName}
                  </span>
                  <span className="type-body-s-strong whitespace-nowrap text-fg">
                    {naira.format(price)}
                  </span>
                </div>
                {issue && (
                  <span className="type-body-s flex items-start gap-1.5 text-danger">
                    <TriangleAlert
                      {...icon}
                      aria-hidden
                      className="mt-px shrink-0"
                    />
                    {issue.message}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {(allergies || instructions) && (
          <Card className="flex flex-col gap-1.5">
            <h2 className="type-body-s-strong text-fg">
              Notes for the kitchen
            </h2>
            {allergies && (
              <p className="type-body-s text-fg-secondary">
                <span className="text-fg">Allergies:</span> {allergies}
              </p>
            )}
            {instructions && (
              <p className="type-body-s whitespace-pre-line text-fg-secondary">
                {instructions}
              </p>
            )}
          </Card>
        )}

        <Card>
          <FeeList>
            <FeeRow label="Food" amount={naira.format(subtotal)} />
            {couponDiscount > 0 && <FeeRow label="Coupon discount" amount={`−${naira.format(couponDiscount)}`} />}
            <FeeRow
              type="muted"
              label={pickup ? "Pickup" : "Delivery"}
              amount={pickup ? "Free" : "Quoted on the next step"}
            />
          </FeeList>
          <p className="type-body-s mt-2 border-line border-t pt-3 text-fg-secondary">
            {pickup ? "No courier charge. Collect your order once the kitchen marks it ready. The collection address will be shown after payment." : "When you continue, our courier partner prices delivery to your address before you pay."}
          </p>
        </Card>

        {needsCartFix && (
          <Alert
            tone="warning"
            title={
              kitchenClosed
                ? `${kitchenName} isn't taking orders right now`
                : "Some dishes need changing before you pay"
            }
            action={
              <Link
                href="/basket"
                className={buttonClasses({ variant: "secondary" })}
              >
                Go to cart
              </Link>
            }
          >
            {kitchenClosed
              ? "Try again later, or order from another kitchen."
              : "Fix them in your cart, then come back to checkout."}
          </Alert>
        )}

        <p className="type-body-s flex items-start gap-2 text-fg-secondary">
          <Lock {...icon} aria-hidden className="mt-px shrink-0" />
          Payment is handled by Paystack. Bufer Feast never sees your card
          details.
        </p>

        <form action={orderAction}>
          <Card className="mb-4 flex flex-col gap-2"><label className="type-body-m-strong" htmlFor="checkout-coupon">Coupon code (optional)</label>{account.welcomeCoupon && <Alert tone="success" title="You qualify for ₦5,000 off">Enter <strong>WELCOME</strong> below on your first food order of ₦5,001 or more.</Alert>}<div className="flex gap-2"><input id="checkout-coupon" name="coupon_code" value={couponCode} onChange={e=>{setCouponCode(e.target.value.toUpperCase());setCouponQuote(null);setCouponMessage("");}} maxLength={32} autoComplete="off" placeholder="Enter code" className="min-w-0 flex-1 rounded-control border border-line-strong bg-surface px-3 py-2 text-fg" /><Button type="button" variant="secondary" disabled={!couponCode.trim() || checkingCoupon || placing} onClick={applyCoupon}>{checkingCoupon?"Checking…":"Apply"}</Button></div>{couponMessage && <p role="status" className="type-body-s text-fg-secondary">{couponMessage}</p>}{couponDiscount > 0 && <p className="type-body-s-strong">Food after discount: {naira.format(subtotal - couponDiscount)}</p>}</Card>
          <input
            type="hidden"
            name="cart_items"
            value={JSON.stringify(lines)}
          />
          <input
            type="hidden"
            name="delivery_address"
            value={selected?.address ?? ""}
          />
          <input type="hidden" name="fulfillment_method" value={method} />
          <input type="hidden" name="saved_address_id" value={pickup ? "" : selectedId} />
          <input type="hidden" name="delivery_window" value={deliveryWindow} />
          <input type="hidden" name="scheduled_time" value={scheduledTime} />
          <input type="hidden" name="event_type" value={occasion} />
          <input type="hidden" name="allergies" value={allergies} />
          <input
            type="hidden"
            name="special_instructions"
            value={instructions}
          />
          <ActionBar>
            <Button
              type="submit"
              disabled={placing || needsCartFix || details === undefined || checkingCoupon || (!!couponCode.trim() && !couponDiscount)}
              className="w-full"
            >
              {placing ? (pickup ? "Preparing payment…" : "Getting your delivery quote…") : "Continue to payment"}
            </Button>
          </ActionBar>
        </form>
      </Page>
    );
  }

  return (
    <Page title="Order details" back={{ href: "/basket", label: "Cart" }}>
      <section className="flex flex-col gap-3"><h2 className="type-heading-m">How would you like your food?</h2><div role="group" aria-label="Fulfillment method" className="grid grid-cols-2 gap-3">{(["delivery", "pickup"] as const).map(option => <button key={option} type="button" aria-pressed={method === option} onClick={() => {setMethod(option);setProblems({});}} className={cn("rounded-card border p-4 text-left focus-ring", method === option ? "border-action bg-action-subtle" : "border-line-strong bg-surface")}><span className="type-body-m-strong block">{option === "delivery" ? "Delivery" : "Pickup"}</span><span className="type-body-s text-fg-secondary">{option === "delivery" ? "Courier to your address" : "Collect from kitchen, no fee"}</span></button>)}</div>{pickup && <Alert tone="info" title="Collect from the kitchen">Pay in advance and collect when the kitchen marks the food ready. Collection details appear after payment.</Alert>}</section>
      {!pickup && <section
        className="flex flex-col gap-3"
        aria-labelledby="checkout-address-heading"
      >
        <h2 id="checkout-address-heading" className="type-heading-m text-fg">
          Where should we deliver?
        </h2>

        {account.addresses.length > 0 && (
          <fieldset
            id="checkout-address"
            className="flex flex-col gap-2.5"
            aria-describedby={
              problems.address ? "checkout-address-error" : undefined
            }
          >
            <legend className="sr-only">Saved addresses</legend>
            {account.addresses.map((address) => (
              <div key={address.id} className="flex items-stretch gap-1">
                <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-card border border-line-strong bg-surface p-3.5 has-[:checked]:border-action has-[:checked]:bg-action-subtle has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-action)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
                  <input
                    type="radio"
                    name="address"
                    value={address.id}
                    checked={selectedId === address.id}
                    onChange={() => {
                      setSelectedId(address.id);
                      setProblems((current) => ({
                        ...current,
                        address: undefined,
                      }));
                    }}
                    className="peer sr-only"
                  />
                  <AddressIcon label={address.label} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="type-body-m-strong text-fg">
                      {address.label}
                    </span>
                    <span className="type-body-s text-fg-secondary">
                      {address.address}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className="flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 border-line-strong bg-surface peer-checked:border-action peer-checked:[&>span]:block"
                  >
                    <span className="hidden size-2.5 rounded-full bg-action" />
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => removeAddress(address)}
                  aria-label={`Remove ${address.label}`}
                  className="focus-ring flex w-11 shrink-0 items-center justify-center rounded-control text-fg-secondary hover:bg-quiet hover:text-danger"
                >
                  <Trash2
                    size={18}
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden
                  />
                </button>
              </div>
            ))}
          </fieldset>
        )}

        {selected && (
          <div aria-live="polite">
            {selected.latitude === null ? (
              <p className="type-body-s flex items-start gap-1.5 text-warning">
                <TriangleAlert
                  {...icon}
                  aria-hidden
                  className="mt-px shrink-0"
                />
                This address has no map pin, so we can't check the distance. Add
                it again below for accurate delivery.
              </p>
            ) : currentArea ? (
              currentArea.delivers ? (
                <p className="type-body-s-strong flex items-start gap-1.5 text-success">
                  <Check {...icon} aria-hidden className="mt-px shrink-0" />
                  {kitchenName} delivers here ·{" "}
                  {currentArea.distanceKm.toFixed(1)} km away
                </p>
              ) : (
                <p className="type-body-s-strong flex items-start gap-1.5 text-danger">
                  <TriangleAlert
                    {...icon}
                    aria-hidden
                    className="mt-px shrink-0"
                  />
                  {kitchenName} doesn't deliver here: it's{" "}
                  {currentArea.distanceKm.toFixed(1)} km away. Choose another
                  address or a closer kitchen.
                </p>
              )
            ) : null}
          </div>
        )}

        {problems.address && (
          <FieldError id="checkout-address-error">
            {problems.address}
          </FieldError>
        )}

        {adding ? (
          <Card className="flex flex-col gap-3">
            <h3 className="type-body-m-strong text-fg">New address</h3>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Address name</legend>
              {ADDRESS_LABELS.map((label) => (
                <Chip
                  key={label}
                  size="compact"
                  selected={newLabel === label}
                  onClick={() => setNewLabel(label)}
                >
                  {label}
                </Chip>
              ))}
            </fieldset>
            <label htmlFor="new-address" className="type-body-s-strong text-fg">
              Address
            </label>
            <GoogleAddressInput
              id="new-address"
              tone="light"
              rememberAsDeliveryLocation
              value={newAddress}
              onChange={setNewAddress}
              onLocationChange={setNewLocation}
              placeholder="Street, area or landmark"
              className={cn(
                fieldBoxClasses,
                "type-body-m border-line-strong text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]",
              )}
            />
            {addressError && (
              <FieldError id="new-address-error">{addressError}</FieldError>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="m"
                onClick={addAddress}
                disabled={savingAddress}
              >
                {savingAddress ? "Saving…" : "Save address"}
              </Button>
              {account.addresses.length > 0 && (
                <Button
                  type="button"
                  size="m"
                  variant="ghost"
                  onClick={() => {
                    setAdding(false);
                    setAddressError("");
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </Card>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="focus-ring type-body-m-strong inline-flex h-11 items-center gap-2 self-start rounded-control text-fg-action hover:underline"
          >
            <Plus size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            Add an address
          </button>
        )}
      </section>}

      <section className="flex flex-col gap-1.5">
        <h2 className="type-body-s-strong text-fg">Contact</h2>
        {account.phone ? (
          <>
            <p className="type-body-m text-fg">
              {[account.name, account.phone].filter(Boolean).join(" · ")}
            </p>
            <p className="type-body-s text-fg-secondary">
              {pickup ? "The kitchen can reach you about collection." : "The rider calls this number on arrival."}{" "}
              <Link
                href="/account"
                className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
              >
                Change
              </Link>
            </p>
          </>
        ) : (
          <Alert
            tone="warning"
            title="Add a phone number"
            action={
              <Link
                href="/account"
                className={buttonClasses({ variant: "secondary" })}
              >
                Add it in your account
              </Link>
            }
          >
            {pickup ? "The kitchen needs a way to reach you about collection." : "The rider needs a number to call when they arrive."}
          </Alert>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="type-heading-s text-fg">When</h2>
        <div id="checkout-date" className="flex flex-col gap-1.5">
          <label htmlFor="delivery-date" className="type-body-s-strong text-fg">
            {pickup ? "Pickup date" : "Delivery date"}
          </label>
          <div
            className={cn(
              fieldBoxClasses,
              problems.date ? "border-danger" : "border-line-strong",
            )}
          >
            <Calendar {...icon} aria-hidden className="text-fg-secondary" />
            <input
              id="delivery-date"
              type="date"
              min={today || undefined}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setProblems((current) => ({ ...current, date: undefined }));
              }}
              aria-invalid={problems.date ? true : undefined}
              aria-describedby={
                problems.date ? "delivery-date-error" : undefined
              }
              className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none"
            />
          </div>
          {problems.date && (
            <FieldError id="delivery-date-error">{problems.date}</FieldError>
          )}
        </div>

        {kitchen?.openingHours && <p className="type-body-s text-fg-secondary">Kitchen availability: {kitchen.openingHours} (WAT)</p>}
        <div id="checkout-window" className="flex flex-col gap-1.5">
          <label htmlFor="exact-time" className="type-body-s-strong text-fg">{pickup ? "Preferred pickup time" : "Preferred delivery time"} (WAT)</label>
          <div className={cn(fieldBoxClasses, "border-line-strong sm:max-w-[240px]")}>
            <Clock {...icon} aria-hidden className="text-fg-secondary" />
            <input id="exact-time" type="time" required value={exactTime} onChange={event => {setExactTime(event.target.value);setProblems(current => ({...current, window: undefined}));}} className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none" />
          </div>
          {problems.window && <FieldError id="checkout-window-error">{problems.window}</FieldError>}
          <p className="type-body-s text-fg-secondary">Choose a future time within the kitchen's schedule. The kitchen confirms your order before preparation.</p>
        </div>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="type-body-s-strong mb-2 text-fg">Occasion</legend>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((option) => (
            <Chip
              key={option.value}
              selected={occasion === option.value}
              onClick={() => setOccasion(option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <section className="flex flex-col gap-3">
        <h2 className="type-heading-s text-fg">Notes for the kitchen</h2>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="allergies" className="type-body-s-strong text-fg">
            Allergies (optional)
          </label>
          <input
            id="allergies"
            value={allergies}
            maxLength={500}
            onChange={(event) => setAllergies(event.target.value)}
            placeholder="For example peanuts, shellfish"
            className={cn(
              fieldBoxClasses,
              "type-body-m border-line-strong text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]",
            )}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="instructions" className="type-body-s-strong text-fg">
            Instructions (optional)
          </label>
          <textarea
            id="instructions"
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            value={instructions}
            onChange={(event) => {
              setInstructions(event.target.value);
              saveKitchenNote(activeVendor, event.target.value);
            }}
            placeholder="Labelling, spice level, gate code…"
            className={textAreaClasses}
          />
        </div>
      </section>

      <ActionBar>
        <Button
          type="button"
          onClick={goToReview}
          disabled={!account.phone}
          className="w-full"
        >
          Review order
        </Button>
      </ActionBar>
    </Page>
  );
}

function Page({
  title,
  back,
  children,
}: {
  title: string;
  back:
    | { href: string; label: string }
    | { onClick: () => void; label: string };
  children: ReactNode;
}) {
  const backClasses =
    "focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 self-start rounded-control pr-2 text-fg-secondary hover:text-fg";
  const backContent = (
    <>
      <ChevronLeft size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      {back.label}
    </>
  );
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[640px] flex-col gap-4 px-4 py-4 md:py-8">
        {"href" in back ? (
          <Link href={back.href} className={backClasses}>
            {backContent}
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} className={backClasses}>
            {backContent}
          </button>
        )}
        <h1 className="type-heading-l text-fg md:type-display-l">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function SummaryRow({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <p className="type-body-s-strong flex items-start gap-2.5 text-fg">
      <span className="mt-px flex shrink-0 text-fg-secondary">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Pinned to the bottom on phones, in the page flow from md up. */
function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      ref={stickyActionBarRef}
      className="fixed inset-x-0 bottom-0 z-40 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] md:static md:border-0 md:bg-transparent md:p-0"
    >
      {children}
    </div>
  );
}
