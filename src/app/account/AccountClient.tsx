"use client";

import { cn } from "cn";
import {
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  House,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { chipClasses } from "@/components/ds/chip";
import { SideNav, SideNavItem } from "@/components/ds/side-nav";
import { StatusBadge } from "@/components/ds/status-badge";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import {
  GoogleAddressInput,
  type PickedLocation,
} from "@/components/google-address-input";
import { naira, servingsLabel } from "@/lib/menu-rules";
import { deliveryWhen, orderBadge, orderReference } from "@/lib/order-status";
import {
  addAddress,
  deleteAddress,
  logoutOtherDevices,
  logoutUser,
  updatePhone,
  updateProfileDetails,
} from "./actions";

type Profile = {
  full_name?: string | null;
  phone?: string | null;
  birthday?: string | null;
  marketing_opt_in?: boolean | null;
  primary_address?: string | null;
} | null;

type SavedAddress = { id: string; label: string | null; address: string | null };
type Notice = { tone: "success" | "danger" | "info"; title: string; body?: string } | null;
type OrderSummary = {
  id: string;
  kitchenName: string;
  status: string;
  paymentStatus: string | null;
  headcount: number | null;
  totalPrice: number;
  deliveryFee: number;
  scheduledTime: string | null;
  deliveryWindow: string | null;
  createdAt: string;
};

const navItems = [
  { href: "/account", label: "Profile & security", icon: User },
  { href: "/account#addresses", label: "Addresses", icon: MapPin },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/account#notifications", label: "Notifications", icon: Bell },
  { href: "/account#privacy", label: "Privacy & data", icon: ShieldCheck },
  { href: "/support", label: "Help & support", icon: MessageSquare },
];

function initials(name: string) {
  const parts = name.split(/s+/).filter(Boolean);
  return ((parts[0]?.[0] || "B") + (parts[1]?.[0] || "F")).toUpperCase();
}

function formatWhen(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function birthdayForInput(value: string | null | undefined) {
  if (!value) return "";
  const m = value.match(/^(d{4})-(d{2})-(d{2})/);
  if (!m) return value;
  if (m[1] === "2000") return `${m[3]}/${m[2]}`;
  return value;
}

export default function AccountClient({
  user,
  profile,
  addresses,
  orders,
  signedOut = false,
}: {
  user: { email?: string | null; createdAt?: string | null; lastSignInAt?: string | null };
  profile: Profile;
  addresses: SavedAddress[];
  orders: OrderSummary[];
  signedOut?: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(
    profile?.full_name === "User" ? "" : profile?.full_name || "",
  );
  const [birthday, setBirthday] = useState(birthdayForInput(profile?.birthday));
  const [marketingOptIn, setMarketingOptIn] = useState(!!profile?.marketing_opt_in);
  const [phone, setPhone] = useState(profile?.phone || "");
  const [nameNotice, setNameNotice] = useState<Notice>(null);
  const [phoneNotice, setPhoneNotice] = useState<Notice>(null);
  const [addressNotice, setAddressNotice] = useState<Notice>(null);
  const [securityNotice, setSecurityNotice] = useState<Notice>(null);
  const [logoutNotice, setLogoutNotice] = useState<Notice>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingPhone, setEditingPhone] = useState(!profile?.phone);
  const [label, setLabel] = useState("");
  const [addressValue, setAddressValue] = useState("");
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [savingName, startSaveName] = useTransition();
  const [savingPhone, startSavePhone] = useTransition();
  const [savingAddress, startSaveAddress] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loggingOut, startLogout] = useTransition();
  const [loggingOutOthers, startLogoutOthers] = useTransition();

  const displayName =
    fullName.trim() || (profile?.full_name !== "User" ? profile?.full_name : "") || "Your account";
  const hasPhone = !!profile?.phone;
  const lastSignIn = formatWhen(user.lastSignInAt ?? null);
  const memberSince = formatWhen(user.createdAt ?? null);

  function saveName(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fullName.trim()) return;
    setNameNotice(null);
    startSaveName(async () => {
      try {
        await updateProfileDetails({ fullName, birthday, marketingOptIn });
        setNameNotice({ tone: "success", title: "Profile saved." });
        router.refresh();
      } catch (err) {
        setNameNotice({
          tone: "danger",
          title: "Couldn't save your profile.",
          body: err instanceof Error ? err.message : "Please try again.",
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
        await updatePhone(phone);
        setPhoneNotice({ tone: "success", title: "Phone number saved." });
        setEditingPhone(false);
        router.refresh();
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

  function logoutOthers() {
    setSecurityNotice(null);
    startLogoutOthers(async () => {
      try {
        await logoutOtherDevices();
        setSecurityNotice({ tone: "success", title: "Other sessions were signed out." });
        router.refresh();
      } catch (err) {
        setSecurityNotice({
          tone: "danger",
          title: "Couldn't sign out other devices.",
          body: err instanceof Error ? err.message : "Please try again.",
        });
      }
    });
  }

  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto max-w-[1200px] px-4 py-6 md:px-6 md:py-10">
        <h1 className="type-display-l text-fg">Your account</h1>
        <p className="type-body-s mt-1.5 mb-6 text-fg-secondary">
          Manage your details, delivery places, orders and privacy.
        </p>

        {signedOut && (
          <div className="mb-5">
            <Alert
              tone="warning"
              title="Your session has ended"
              role="alert"
              action={
                <Link href="/login?redirect=/account" className={buttonClasses({ size: "m" })}>
                  Sign in
                </Link>
              }
            >
              Sign in again to manage your account.
            </Alert>
          </div>
        )}

        <div className="grid gap-8 md:grid-cols-[200px_minmax(0,1fr)]">
          <aside className="flex flex-col">
            <div className="mb-5 flex items-center gap-3">
              <div className="type-label-s flex size-10 items-center justify-center rounded-full bg-action-subtle text-action">
                {initials(displayName)}
              </div>
              <div className="min-w-0">
                <p className="type-body-s-strong truncate text-fg">{displayName}</p>
                <p className="type-caption truncate text-fg-tertiary">
                  {user.email || "Account"}
                </p>
              </div>
            </div>

            <div className="hidden md:block">
              <SideNav>
                {navItems.map((item) => (
                  <SideNavItem
                    key={item.label}
                    href={item.href}
                    icon={item.icon}
                    active={item.href === "/account"}
                  >
                    {item.label}
                  </SideNavItem>
                ))}
              </SideNav>
            </div>
            <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:hidden" aria-label="Account sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.href === "/account";
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={chipClasses({ selected: active, size: "compact", className: "gap-2" })}
                  >
                    <Icon size={14} aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={logout}
              disabled={loggingOut || signedOut}
              className="focus-ring type-body-s mt-6 self-start rounded-control text-action hover:underline disabled:opacity-60"
            >
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </aside>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)]">
            <div className="flex min-w-0 flex-col gap-5">
              <Card className="md:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="type-heading-s text-fg">Personal details</h2>
                  <Button
                    type="submit"
                    form="account-name-form"
                    variant="ghost"
                    size="m"
                    className="h-9 border border-line"
                    disabled={savingName || signedOut}
                  >
                    {savingName ? "Saving..." : "Save changes"}
                  </Button>
                </div>

                <form id="account-name-form" onSubmit={saveName} className="mt-4 flex flex-col gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      label="Full name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Kemi Adebayo"
                      autoComplete="name"
                    />
                    <TextField
                      label="Email"
                      value={user.email || ""}
                      readOnly
                      disabled
                      helper="Used for receipts and sign-in"
                    />
                    <TextField
                      label="Birthday (optional)"
                      value={birthday}
                      onChange={(event) => setBirthday(event.target.value)}
                      placeholder="DD / MM"
                      helper="Saved to your Supabase profile"
                    />
                  </div>
                  <label className="type-body-s flex items-start gap-3 text-fg">
                    <input
                      type="checkbox"
                      checked={marketingOptIn}
                      onChange={(event) => setMarketingOptIn(event.target.checked)}
                      className="mt-0.5"
                    />
                    <span>Send me offers and promotions (optional)</span>
                  </label>
                  {nameNotice && (
                    <Alert tone={nameNotice.tone === "info" ? "info" : nameNotice.tone} title={nameNotice.title} role={nameNotice.tone === "danger" ? "alert" : "status"}>
                      {nameNotice.body}
                    </Alert>
                  )}
                </form>

                <div className="mt-4 border-t border-line pt-4">
                  <form onSubmit={savePhone} className="flex flex-col gap-3">
                    <div className="flex items-end gap-3">
                      <div className="min-w-0 flex-1">
                        <TextField
                          label="Phone number"
                          type="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="0801 000 0000"
                          autoComplete="tel"
                          helper={hasPhone && !editingPhone ? "Saved in your Supabase profile." : "So the kitchen and rider can reach you on delivery day."}
                          readOnly={hasPhone && !editingPhone}
                        />
                      </div>
                      {hasPhone && !editingPhone ? (
                        <Button type="button" variant="secondary" size="m" className="mb-0 h-10" onClick={() => setEditingPhone(true)}>
                          Change number
                        </Button>
                      ) : null}
                    </div>
                    {phoneNotice && (
                      <Alert tone={phoneNotice.tone === "info" ? "info" : phoneNotice.tone} title={phoneNotice.title} role={phoneNotice.tone === "danger" ? "alert" : "status"}>
                        {phoneNotice.body}
                      </Alert>
                    )}
                    {(!hasPhone || editingPhone) && (
                      <div className="flex gap-2">
                        <Button type="submit" size="m" disabled={savingPhone || signedOut}>
                          {savingPhone ? "Saving..." : "Save phone number"}
                        </Button>
                        {hasPhone && editingPhone && (
                          <Button type="button" variant="secondary" size="m" onClick={() => { setEditingPhone(false); setPhone(profile?.phone || ""); }}>
                            Cancel
                          </Button>
                        )}
                      </div>
                    )}
                  </form>
                </div>
              </Card>

              <Card id="addresses" className="md:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="type-heading-s text-fg">Saved addresses</h2>
                  {!showAddressForm && (
                    <Button variant="secondary" size="m" className="h-9" onClick={() => setShowAddressForm(true)} disabled={signedOut}>
                      <Plus size={14} aria-hidden />
                      Add address
                    </Button>
                  )}
                </div>

                {addressNotice && (
                  <div className="mt-4">
                    <Alert tone={addressNotice.tone === "info" ? "info" : addressNotice.tone} title={addressNotice.title} role={addressNotice.tone === "danger" ? "alert" : "status"}>
                      {addressNotice.body}
                    </Alert>
                  </div>
                )}

                {addresses.length === 0 && !profile?.primary_address ? (
                  <p className="type-body-s mt-4 text-fg-secondary">No saved addresses yet. Add one for faster checkout.</p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {profile?.primary_address && !addresses.some((a) => a.address === profile.primary_address) && (
                      <div className="flex flex-col gap-1.5 rounded-control border border-line p-3">
                        <div className="flex items-center gap-2">
                          <House size={14} className="text-action" aria-hidden />
                          <span className="type-body-s-strong text-fg">Primary address</span>
                        </div>
                        <p className="type-caption text-fg-secondary">{profile.primary_address}</p>
                        <p className="type-caption mt-auto pt-1 text-fg-tertiary">From your Supabase profile</p>
                      </div>
                    )}
                    {addresses.map((item, index) => {
                      const Icon = index % 3 === 1 ? Building2 : index % 3 === 2 ? CalendarDays : House;
                      return (
                        <div key={item.id} className="flex flex-col gap-1.5 rounded-control border border-line p-3">
                          <div className="flex items-center gap-2">
                            <Icon size={14} className="text-action" aria-hidden />
                            <span className="type-body-s-strong text-fg">{item.label || "Address"}</span>
                          </div>
                          <p className="type-caption text-fg-secondary">{item.address || "No address yet."}</p>
                          <div className="mt-auto flex gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => removeAddress(item.id, item.label || "this address")}
                              disabled={deletingId === item.id || signedOut}
                              className="focus-ring type-caption rounded-sm text-fg-tertiary hover:text-danger disabled:opacity-50"
                            >
                              {deletingId === item.id ? "Removing..." : "Remove"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showAddressForm && (
                  <form onSubmit={saveAddress} className="mt-4 flex flex-col gap-3 rounded-card border border-line bg-sunken p-4">
                    <TextField label="Label" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Home, office, venue" maxLength={50} required />
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="account-address" className="type-body-s-strong text-fg">Delivery address</label>
                      <div className={cn(fieldBoxClasses, "relative border-line-strong")}>
                        <MapPin size={18} className="shrink-0 text-fg-secondary" aria-hidden />
                        <GoogleAddressInput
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
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="m" disabled={savingAddress || signedOut}>{savingAddress ? "Saving..." : "Save address"}</Button>
                      <Button type="button" variant="secondary" size="m" onClick={() => { setShowAddressForm(false); setLabel(""); setAddressValue(""); setLocation(null); }}>Cancel</Button>
                    </div>
                  </form>
                )}
              </Card>

              <Card className="md:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="type-heading-s text-fg">Recent orders</h2>
                  <Link href="/orders" className="focus-ring type-caption rounded-control text-action hover:underline">
                    {orders.length > 0 ? `Showing ${Math.min(3, orders.length)} of ${orders.length} - View all` : "View all"}
                  </Link>
                </div>
                {orders.length === 0 ? (
                  <p className="type-body-s mt-4 text-fg-secondary">No orders yet. Your real orders from Supabase will appear here.</p>
                ) : (
                  <div className="mt-2 divide-y divide-line">
                    {orders.slice(0, 3).map((order) => {
                      const badge = orderBadge(order.status, order.paymentStatus);
                      const when = deliveryWhen(order.scheduledTime, order.deliveryWindow);
                      const total = order.totalPrice + order.deliveryFee;
                      return (
                        <div key={order.id} className="flex items-center gap-3.5 py-3.5">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-action-subtle text-action">
                            <Package size={16} aria-hidden />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="type-caption text-fg-tertiary">{orderReference(order.id)}</span>
                              <StatusBadge status={badge.status} label={badge.label} className="h-5 pr-2 pl-1.5" />
                            </div>
                            <p className="type-body-s-strong mt-0.5 text-fg">{order.kitchenName}</p>
                            <p className="type-caption mt-0.5 text-fg-tertiary">
                              {[when, order.headcount ? servingsLabel(order.headcount) : null].filter(Boolean).join(" ? ") || "Order details in progress"}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <span className="type-numeric-m text-fg">{naira.format(total)}</span>
                            <Link href={`/orders/${order.id}`} className={buttonClasses({ variant: "secondary", size: "m", className: "h-9" })}>View</Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            <div className="flex flex-col gap-5">
              <Card className="md:p-5">
                <h2 className="type-heading-s text-fg">Sign-in and security</h2>
                <div className="mt-4 flex flex-col gap-3">
                  <p className="type-body-s flex items-center gap-2 text-success">
                    <CheckCircle2 size={14} aria-hidden />
                    <span>Signed in with Supabase Auth</span>
                  </p>
                  <p className="type-caption text-fg-tertiary">
                    Last sign-in{" "}
                    <span className="type-body-s-strong text-fg-secondary">{lastSignIn || "Not available from Supabase"}</span>
                  </p>
                  <p className="type-caption text-fg-tertiary">
                    Account created{" "}
                    <span className="type-body-s-strong text-fg-secondary">{memberSince || "Not available"}</span>
                  </p>
                  {securityNotice && (
                    <Alert tone={securityNotice.tone === "info" ? "info" : securityNotice.tone} title={securityNotice.title} role={securityNotice.tone === "danger" ? "alert" : "status"}>
                      {securityNotice.body}
                    </Alert>
                  )}
                  <Button variant="secondary" size="m" className="mt-1 h-10 w-full" onClick={logoutOthers} disabled={loggingOutOthers || signedOut}>
                    {loggingOutOthers ? "Signing out..." : "Sign out of other devices"}
                  </Button>
                </div>
              </Card>

              <Card className="md:p-5">
                <h2 className="type-heading-s text-fg">Payments</h2>
                <div className="mt-3 flex flex-col gap-2">
                  <p className="type-body-s text-fg-secondary">Bufer Feast doesn't store card details. You pay on the payment provider's page each time.</p>
                  <p className="type-body-s flex items-start gap-2 text-fg-secondary">
                    <Lock size={14} className="mt-0.5 shrink-0 text-fg-tertiary" aria-hidden />
                    <span>Refunds return to the original payment method.</span>
                  </p>
                </div>
              </Card>

              <Card id="notifications" className="md:p-5">
                <h2 className="type-heading-s text-fg">Notifications</h2>
                <div className="mt-3 flex flex-col gap-1">
                  <label className="type-body-s flex items-start gap-3 py-1 text-fg">
                    <input type="checkbox" checked={marketingOptIn} onChange={(event) => setMarketingOptIn(event.target.checked)} className="mt-0.5" />
                    <span>Offers and promotions (saved to your profile)</span>
                  </label>
                </div>
                <p className="type-caption mt-2 text-fg-tertiary">
                  Order update channel preferences are not stored in Supabase yet. Save profile changes above to update your marketing preference.
                </p>
              </Card>

              <Card id="privacy" className="md:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="type-heading-s text-fg">Privacy and data</h2>
                </div>
                <p className="type-body-s mt-3 text-fg-secondary">Your account data is stored in Supabase. For data export or deletion requests, contact support and we'll handle it through the right process.</p>
                <a
                  href={`mailto:buferfeast@gmail.com?subject=${encodeURIComponent("Data request")}&body=${encodeURIComponent(`Hello Bufer Feast,\n\nI would like help with my account data.\n\nAccount email: ${user.email || ""}\nRequest: `)}`}
                  className={buttonClasses({ variant: "secondary", size: "m", className: "mt-3 h-10 w-full" })}
                >
                  Contact support about my data
                </a>
                <p className="type-caption mt-3 text-fg-tertiary">Self-serve export/deletion is not available in Supabase-backed workflows yet.</p>
              </Card>

              {logoutNotice && (
                <Alert tone={logoutNotice.tone === "info" ? "info" : logoutNotice.tone} title={logoutNotice.title} role="alert">{logoutNotice.body}</Alert>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
