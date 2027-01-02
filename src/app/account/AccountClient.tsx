"use client";

import {
  CheckCircle2,
  LogOut,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Trash2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { TextField } from "@/components/ds/text-field";
import { CustomerPage } from "@/components/customer-page";
import {
  GoogleAddressInput,
  type PickedLocation,
} from "@/components/google-address-input";
import {
  addAddress,
  deleteAddress,
  logoutUser,
} from "./actions";

async function saveProfileField(field: "full_name" | "phone", value: string): Promise<string> {
  const response = await fetch("/api/account/profile", {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ field, value }), credentials: "same-origin",
  }).catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response?.ok || result?.ok !== true || typeof result?.value !== "string") {
    throw new Error(typeof result?.error === "string" ? result.error : "We couldn’t confirm the save. Refresh your account before trying again.");
  }
  return result.value;
}

type Profile = { full_name?: string | null; phone?: string | null } | null;
type SavedAddress = { id: string; label: string | null; address: string | null };
type Notice = { tone: "success" | "danger"; title: string; body?: string } | null;

export default function AccountClient({
  user,
  profile,
  addresses,
  signedOut = false,
  welcomeCoupon = false,
}: {
  user: { email?: string | null };
  profile: Profile;
  addresses: SavedAddress[];
  signedOut?: boolean;
  welcomeCoupon?: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(
    profile?.full_name === "User" ? "" : profile?.full_name || "",
  );
  const [phone, setPhone] = useState(profile?.phone || "");
  const [savedName, setSavedName] = useState(profile?.full_name === "User" ? "" : profile?.full_name || "");
  const [savedPhone, setSavedPhone] = useState(profile?.phone || "");
  const [nameNotice, setNameNotice] = useState<Notice>(null);
  const [phoneNotice, setPhoneNotice] = useState<Notice>(null);
  const [addressNotice, setAddressNotice] = useState<Notice>(null);
  const [logoutNotice, setLogoutNotice] = useState<Notice>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [label, setLabel] = useState("");
  const [addressValue, setAddressValue] = useState("");
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [savingName, startSaveName] = useTransition();
  const [savingPhone, startSavePhone] = useTransition();
  const [savingAddress, startSaveAddress] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loggingOut, startLogout] = useTransition();

  const hasName = Boolean(savedName);
  const hasPhone = Boolean(savedPhone);
  const hasAddress = addresses.length > 0;
  const completion = (hasName ? 34 : 0) + (hasPhone ? 33 : 0) + (hasAddress ? 33 : 0);
  const missing = [
    !hasName ? "full name" : null,
    !hasPhone ? "phone number" : null,
    !hasAddress ? "a saved address" : null,
  ].filter(Boolean) as string[];

  function saveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fullName.trim()) return;
    setNameNotice(null);
    startSaveName(async () => {
      try {
        const confirmed = await saveProfileField("full_name", fullName);
        setSavedName(confirmed);
        setNameNotice({ tone: "success", title: "Name saved." });
      } catch (err) {
        setNameNotice({
          tone: "danger",
          title: "Couldn't save your name.",
          body: err instanceof Error ? err.message : "Refresh your account to check whether your changes were saved.",
        });
      }
    });
  }

  function savePhone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!phone.trim()) return;
    setPhoneNotice(null);
    startSavePhone(async () => {
      try {
        const confirmed = await saveProfileField("phone", phone);
        setSavedPhone(confirmed);
        setPhoneNotice({ tone: "success", title: "Phone number saved." });
      } catch (err) {
        setPhoneNotice({
          tone: "danger",
          title: "Couldn't save your phone number.",
          body: err instanceof Error ? err.message : "Please try again.",
        });
      }
    });
  }

  function saveAddress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label.trim() || !addressValue.trim()) {
      setAddressNotice({
        tone: "danger",
        title: "Add a label and address.",
        body: "Both are needed so you can pick the right place at checkout.",
      });
      return;
    }
    setAddressNotice(null);
    startSaveAddress(async () => {
      try {
        await addAddress(label, addressValue, location);
        setLabel("");
        setAddressValue("");
        setLocation(null);
        setShowAddressForm(false);
        setAddressNotice({ tone: "success", title: "Address saved." });
        router.refresh();
      } catch (err) {
        setAddressNotice({
          tone: "danger",
          title: "Couldn't save that address.",
          body: err instanceof Error ? err.message : "Please try again.",
        });
      }
    });
  }

  function removeAddress(id: string, addressLabel: string) {
    if (!window.confirm(`Remove ${addressLabel || "this address"}?`)) return;
    setAddressNotice(null);
    setDeletingId(id);
    void (async () => {
      try {
        await deleteAddress(id);
        setAddressNotice({ tone: "success", title: "Address removed." });
        router.refresh();
      } catch (err) {
        setAddressNotice({
          tone: "danger",
          title: "Couldn't remove that address.",
          body: err instanceof Error ? err.message : "Please try again.",
        });
      } finally {
        setDeletingId(null);
      }
    })();
  }

  function logout() {
    setLogoutNotice(null);
    startLogout(async () => {
      try {
        await logoutUser();
        router.replace("/login");
        router.refresh();
      } catch (err) {
        setLogoutNotice({
          tone: "danger",
          title: "Couldn't sign you out.",
          body: err instanceof Error ? err.message : "Please try again.",
        });
      }
    });
  }

  return (
    <CustomerPage title="Your account" back={{ href: "/", label: "Home" }}>
      {welcomeCoupon && <Alert tone="success" title="Your ₦5,000 welcome coupon is ready">Use code <strong>WELCOME</strong> at checkout on your first food order of ₦5,001 or more. Delivery is excluded.</Alert>}
      <p className="type-body-m -mt-2 text-fg-secondary">
        Manage your details, saved addresses and sign-in.
      </p>

      {signedOut && (
        <Alert
          tone="warning"
          title="Your session has ended"
          role="alert"
          action={
            <Link
              href="/login?redirect=/account"
              className={buttonClasses({ size: "m" })}
            >
              Sign in
            </Link>
          }
        >
          Sign in again to manage your account.
        </Alert>
      )}

      <Card className="flex flex-col gap-4 md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="type-body-s-strong text-fg-secondary">Profile</p>
            <h2 className="type-heading-s text-fg">
              {hasName ? savedName : "Finish setting up your account"}
            </h2>
            <p className="type-body-s text-fg-secondary">{user.email}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="type-numeric-m text-fg">{completion}%</p>
            <p className="type-caption text-fg-tertiary">complete</p>
          </div>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-sunken"
          role="progressbar"
          aria-label="Profile completion"
          aria-valuenow={completion}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-action transition-[width] duration-300"
            style={{ width: `${completion}%` }}
          />
        </div>
        {missing.length > 0 ? (
          <Alert tone="info" title="A few details are still missing">
            Add {missing.join(", ")} so checkout is quick when you order.
          </Alert>
        ) : (
          <p className="type-body-s flex items-center gap-2 text-success">
            <CheckCircle2 size={16} aria-hidden />
            Your details are ready for checkout.
          </p>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-4 md:p-6">
          <div className="flex items-center gap-2">
            <UserRound size={20} className="text-fg-action" aria-hidden />
            <h2 className="type-heading-s text-fg">Personal details</h2>
          </div>

          <form onSubmit={saveName} className="flex flex-col gap-3">
            <TextField
              label="Name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Your name"
              autoComplete="name"
              required
            />
            {nameNotice && (
              <Alert tone={nameNotice.tone} title={nameNotice.title} role={nameNotice.tone === "danger" ? "alert" : "status"}>
                {nameNotice.body}
              </Alert>
            )}
            <Button type="submit" disabled={savingName || signedOut} className="self-start">
              {savingName ? "Saving..." : "Save name"}
            </Button>
          </form>

          <div className="border-t border-line pt-4">
            <form onSubmit={savePhone} className="flex flex-col gap-3">
              <TextField
                label="Phone number"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="0801 000 0000"
                autoComplete="tel"
                helper="So the kitchen and rider can reach you on delivery day."
                required
              />
              {phoneNotice && (
                <Alert tone={phoneNotice.tone} title={phoneNotice.title} role={phoneNotice.tone === "danger" ? "alert" : "status"}>
                  {phoneNotice.body}
                </Alert>
              )}
              <Button type="submit" disabled={savingPhone || signedOut} className="self-start">
                {savingPhone ? "Saving..." : "Save phone number"}
              </Button>
            </form>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin size={20} className="text-fg-action" aria-hidden />
              <h2 className="type-heading-s text-fg">Saved addresses</h2>
            </div>
            {addresses.length > 0 && !showAddressForm && (
              <Button
                variant="ghost"
                size="m"
                onClick={() => setShowAddressForm(true)}
                disabled={signedOut}
              >
                Add address
              </Button>
            )}
          </div>

          {addressNotice && (
            <Alert tone={addressNotice.tone} title={addressNotice.title} role={addressNotice.tone === "danger" ? "alert" : "status"}>
              {addressNotice.body}
            </Alert>
          )}

          {addresses.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {addresses.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-card border border-line bg-quiet p-3"
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-control bg-action-subtle text-fg-action">
                    <MapPin size={18} aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="type-body-m-strong text-fg">{item.label || "Address"}</p>
                    <p className="type-body-s mt-0.5 break-words text-fg-secondary">{item.address}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAddress(item.id, item.label || "this address")}
                    disabled={deletingId === item.id || signedOut}
                    className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-fg-secondary hover:bg-danger-subtle hover:text-danger disabled:opacity-50"
                    aria-label={`Remove ${item.label || "address"}`}
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : !showAddressForm ? (
            <div className="rounded-card border border-line bg-quiet p-4">
              <p className="type-body-m-strong text-fg">No saved addresses yet</p>
              <p className="type-body-s mt-1 text-fg-secondary">
                Save a delivery address to complete your profile and check out faster.
              </p>
              <Button
                size="m"
                onClick={() => setShowAddressForm(true)}
                disabled={signedOut}
                className="mt-3"
              >
                Add address
              </Button>
            </div>
          ) : null}

          {showAddressForm && (
            <form onSubmit={saveAddress} className="flex flex-col gap-3 rounded-card border border-line bg-sunken p-4">
              <TextField
                label="Label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Home, office, venue"
                maxLength={50}
                required
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="account-address" className="type-body-s-strong text-fg">
                  Delivery address
                </label>
                <GoogleAddressInput
                  framed
                  showPinIcon
                  id="account-address"
                  ariaLabel="Delivery address"
                  value={addressValue}
                  onChange={setAddressValue}
                  onLocationChange={setLocation}
                  placeholder="Search for your delivery address"
                  showMap={false}
                  tone="light"
                  rememberAsDeliveryLocation
                  required
                  className="type-body-m h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="m" disabled={savingAddress || signedOut}>
                  {savingAddress ? "Saving..." : "Save address"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="m"
                  onClick={() => {
                    setShowAddressForm(false);
                    setLabel("");
                    setAddressValue("");
                    setLocation(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-3 md:p-6">
        <h2 className="type-heading-s text-fg">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/account/referrals" className="focus-ring flex items-center gap-3 rounded-card border border-line bg-quiet p-4 hover:border-line-strong hover:bg-surface">
            <span><span className="type-body-m-strong block text-fg">Rewards and bonuses</span><span className="type-body-s text-fg-secondary">Coupons and referral earnings</span></span>
          </Link>
          <Link
            href="/orders"
            className="focus-ring flex items-center gap-3 rounded-card border border-line bg-quiet p-4 hover:border-line-strong hover:bg-surface"
          >
            <ShoppingBag size={20} className="text-fg-action" aria-hidden />
            <span>
              <span className="type-body-m-strong block text-fg">My orders</span>
              <span className="type-body-s text-fg-secondary">Track and review orders</span>
            </span>
          </Link>
          <Link
            href="/support"
            className="focus-ring flex items-center gap-3 rounded-card border border-line bg-quiet p-4 hover:border-line-strong hover:bg-surface"
          >
            <MessageCircle size={20} className="text-fg-action" aria-hidden />
            <span>
              <span className="type-body-m-strong block text-fg">Support</span>
              <span className="type-body-s text-fg-secondary">Get help with an order</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut || signedOut}
            className="focus-ring flex items-center gap-3 rounded-card border border-danger/30 bg-danger-subtle p-4 text-left hover:brightness-[0.99] disabled:opacity-60"
          >
            <LogOut size={20} className="text-danger" aria-hidden />
            <span>
              <span className="type-body-m-strong block text-danger">
                {loggingOut ? "Signing out..." : "Sign out"}
              </span>
              <span className="type-body-s text-fg-secondary">Sign out on this device</span>
            </span>
          </button>
        </div>
        {logoutNotice && (
          <Alert tone={logoutNotice.tone} title={logoutNotice.title} role="alert">
            {logoutNotice.body}
          </Alert>
        )}
      </Card>
    </CustomerPage>
  );
}
