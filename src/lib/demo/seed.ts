import "server-only";
import type { Row } from "./db";

// Sample data for demo mode. Dates are relative to today so the demo always
// has orders waiting, in progress and delivered. Every name, phone number and
// address here is made up.

/** Fixed ids, so links stay the same after a reset. */
export const DEMO_IDS = {
  customer: "d0000000-0000-4000-8000-000000000001",
  customer2: "d0000000-0000-4000-8000-000000000002",
  vendor: "d0000000-0000-4000-8000-000000000011",
  vendor2: "d0000000-0000-4000-8000-000000000012",
  vendor3: "d0000000-0000-4000-8000-000000000013",
  applicant: "d0000000-0000-4000-8000-000000000021",
  applicant2: "d0000000-0000-4000-8000-000000000022",
  admin: "d0000000-0000-4000-8000-000000000031",
} as const;

/** The accounts offered on the demo sign-in page. */
export const DEMO_ACCOUNTS = [
  { id: DEMO_IDS.customer, label: "Customer", name: "Kemi Adeyemi", note: "Has orders in every state, from waiting to delivered" },
  { id: DEMO_IDS.vendor, label: "Vendor", name: "Mama Tolu's Kitchen", note: "Approved kitchen with new, in-progress and past orders" },
  { id: DEMO_IDS.vendor2, label: "Vendor", name: "Bukka Republic", note: "A second, quieter kitchen" },
  { id: DEMO_IDS.applicant, label: "Vendor applicant", name: "Chops by Ada", note: "Application waiting for review" },
  { id: DEMO_IDS.applicant2, label: "Vendor applicant", name: "Musa's Suya Spot", note: "Asked to send a clearer ID photo" },
  { id: DEMO_IDS.admin, label: "Admin", name: "Bufer Feast admin", note: "Reviews vendor applications and sees all orders" },
] as const;

/**
 * A fixed id per sample row. The first block is scrambled so order
 * references (the first 8 characters, like #3C6EF372) differ.
 */
const UUID = (prefix: string, n: number) => {
  const scrambled = (((n + Number.parseInt(prefix.slice(0, 4), 16)) * 2654435761) >>> 0)
    .toString(16)
    .padStart(8, "0");
  return `${scrambled}-${prefix.slice(0, 4)}-4000-8000-${prefix.slice(4)}${String(n).padStart(12 - prefix.slice(4).length, "0")}`;
};

/** YYYY-MM-DD in Lagos, `days` from today. */
function lagosDay(days: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/** A Lagos date and time as an ISO timestamp (UTC), like Supabase returns. */
function at(days: number, time = "12:00") {
  return new Date(`${lagosDay(days)}T${time}:00+01:00`).toISOString();
}

export function demoSeed(): Record<string, Row[]> {
  const { customer, customer2, vendor, vendor2, vendor3, applicant, applicant2, admin } = DEMO_IDS;

  const users: Row[] = [
    { id: customer, email: "kemi@example.com", user_metadata: { full_name: "Kemi Adeyemi" } },
    { id: customer2, email: "chidi@example.com", user_metadata: { full_name: "Chidi Okafor" } },
    { id: vendor, email: "tolu@example.com", user_metadata: { full_name: "Tolu Ogunleye" } },
    { id: vendor2, email: "femi@example.com", user_metadata: { full_name: "Femi Bello" } },
    { id: vendor3, email: "basira@example.com", user_metadata: { full_name: "Basira Lawal" } },
    { id: applicant, email: "ada@example.com", user_metadata: { full_name: "Ada Nwosu" } },
    { id: applicant2, email: "musa@example.com", user_metadata: { full_name: "Musa Garba" } },
    { id: admin, email: "admin@example.com", user_metadata: { full_name: "Bufer Feast admin" } },
  ].map((user) => ({ ...user, created_at: at(-60) }));

  const kitchen = (row: Row): Row => ({
    role: "vendor",
    status: "active",
    is_open: true,
    delivery_radius_km: 15,
    notify_email: true,
    created_at: at(-60),
    ...row,
  });

  const profiles: Row[] = [
    { id: customer, email: "kemi@example.com", full_name: "Kemi Adeyemi", phone: "08000000001", role: "customer", status: "active", primary_address: "12 Herbert Macaulay Way, Yaba, Lagos", created_at: at(-45) },
    { id: customer2, email: "chidi@example.com", full_name: "Chidi Okafor", phone: "08000000002", role: "customer", status: "active", primary_address: "Admiralty Way, Lekki Phase 1, Lagos", created_at: at(-30) },
    kitchen({
      id: vendor, email: "tolu@example.com", full_name: "Tolu Ogunleye", phone: "08000000011",
      business_name: "Mama Tolu's Kitchen", logo_url: "/demo/logos/mama-tolu.png", vendor_type: "home_food",
      location: "Onike, Yaba, Lagos", location_latitude: 6.5095, location_longitude: 3.3711,
      opening_hours: "Mon, Tue, Wed, Thu, Fri, Sat · 08:00–18:00",
      bio: "Home-style party food from Yaba: smoky jollof, small chops and more.",
    }),
    kitchen({
      id: vendor2, email: "femi@example.com", full_name: "Femi Bello", phone: "08000000012",
      business_name: "Bukka Republic", logo_url: "/demo/logos/bukka-republic.png", vendor_type: "restaurant",
      location: "Admiralty Way, Lekki Phase 1, Lagos", location_latitude: 6.4474, location_longitude: 3.4723,
      delivery_radius_km: 20, opening_hours: "Mon, Tue, Wed, Thu, Fri, Sat, Sun · 10:00–21:00",
    }),
    kitchen({
      id: vendor3, email: "basira@example.com", full_name: "Basira Lawal", phone: "08000000013",
      business_name: "Iya Basira Local Pot", logo_url: "/demo/logos/iya-basira.png", vendor_type: "local_dish",
      location: "Bode Thomas, Surulere, Lagos", location_latitude: 6.4969, location_longitude: 3.3481,
      delivery_radius_km: 10, is_open: false, opening_hours: "Tue, Wed, Thu, Fri, Sat · 09:00–17:00",
    }),
    kitchen({
      id: applicant, email: "ada@example.com", full_name: "Ada Nwosu", phone: "08000000021",
      business_name: "Chops by Ada", vendor_type: "home_food", status: "pending", is_open: false,
      location: "Ikeja GRA, Lagos", location_latitude: 6.5786, location_longitude: 3.3515,
      created_at: at(-2),
    }),
    kitchen({
      id: applicant2, email: "musa@example.com", full_name: "Musa Garba", phone: "08000000022",
      business_name: "Musa's Suya Spot", vendor_type: "local_dish", status: "pending", is_open: false,
      location: "Allen Avenue, Ikeja, Lagos", location_latitude: 6.6018, location_longitude: 3.3515,
      created_at: at(-4),
    }),
    { id: admin, email: "admin@example.com", full_name: "Bufer Feast admin", role: "admin", status: "active", created_at: at(-90) },
  ];

  const application = (row: Row): Row => ({
    id: crypto.randomUUID(),
    full_legal_name: row.full_name,
    category: row.vendor_type,
    public_area: row.location,
    public_address: row.location,
    id_proof_type: "national_id",
    id_proof_number: "00000000000",
    cac_number: "BN 0000000",
    id_document_url: "demo/id.pdf",
    cac_document_url: "demo/cac.pdf",
    bank_name: "Demo Bank",
    account_number: "0000000000",
    account_name: row.full_name,
    ...row,
  });

  const fernami_vendor_applications: Row[] = [
    application({ user_id: vendor, business_name: "Mama Tolu's Kitchen", full_name: "Tolu Ogunleye", email: "tolu@example.com", phone: "08000000011", vendor_type: "home_food", location: "Onike, Yaba, Lagos", status: "approved", submitted_at: at(-62), reviewed_at: at(-60), created_at: at(-62) }),
    application({ user_id: vendor2, business_name: "Bukka Republic", full_name: "Femi Bello", email: "femi@example.com", phone: "08000000012", vendor_type: "restaurant", location: "Admiralty Way, Lekki Phase 1, Lagos", status: "approved", submitted_at: at(-62), reviewed_at: at(-60), created_at: at(-62) }),
    application({ user_id: vendor3, business_name: "Iya Basira Local Pot", full_name: "Basira Lawal", email: "basira@example.com", phone: "08000000013", vendor_type: "local_dish", location: "Bode Thomas, Surulere, Lagos", status: "approved", submitted_at: at(-62), reviewed_at: at(-60), created_at: at(-62) }),
    application({ user_id: applicant, business_name: "Chops by Ada", full_name: "Ada Nwosu", email: "ada@example.com", phone: "08000000021", vendor_type: "home_food", location: "Ikeja GRA, Lagos", status: "pending_review", submitted_at: at(-2), created_at: at(-2) }),
    application({
      user_id: applicant2, business_name: "Musa's Suya Spot", full_name: "Musa Garba", email: "musa@example.com", phone: "08000000022", vendor_type: "local_dish", location: "Allen Avenue, Ikeja, Lagos", status: "pending_review", submitted_at: at(-4), created_at: at(-4),
      changes_requested_at: at(-1, "10:20"), changes_requested_by: admin, changes_requested_items: ["id_document"],
      changes_requested_note: "The ID photo is blurred. Please upload a clearer photo of the front of your ID.",
    }),
  ];

  const dish = (n: number, row: Row): Row => ({
    id: UUID("d1000000", n),
    description: null,
    image_url: null,
    cut_off_time: null,
    status: "published",
    created_at: at(-50 + n),
    ...row,
    base_servings: row.min_order_quantity,
  });

  const menus: Row[] = [
    dish(1, { vendor_id: vendor, title: "Party jollof rice and chicken", image_url: "/demo/food/jollof-rice.jpg", description: "Smoky party jollof with grilled chicken and fried plantain.", category: "Rice Dishes", price_per_serving: 2800, min_order_quantity: 10, max_supply_limit: 200, cut_off_time: "10:00:00", allergens: "Celery" }),
    dish(2, { vendor_id: vendor, title: "Small chops platter", image_url: "/demo/food/small-chops.jpg", description: "Puff-puff, spring rolls, samosa and peppered gizzard.", category: "Party Trays & Platters", price_per_serving: 450, min_order_quantity: 50, max_supply_limit: 500, allergens: "Gluten, Egg, Peanut" }),
    dish(3, { vendor_id: vendor, title: "Fried rice and turkey", image_url: "/demo/food/fried-rice.jpg", description: "Vegetable fried rice with peppered turkey.", category: "Rice Dishes", price_per_serving: 3000, min_order_quantity: 10, max_supply_limit: 150, allergens: "Egg, Soy" }),
    dish(4, { vendor_id: vendor, title: "Ofada rice and ayamase", image_url: "/demo/food/ofada-rice.jpg", category: "Rice Dishes", price_per_serving: 3400, min_order_quantity: 10, max_supply_limit: 80, allergens: null, status: "draft" }),
    dish(5, { vendor_id: vendor2, title: "Amala, ewedu and gbegiri", image_url: "/demo/food/amala-ewedu.jpg", description: "With assorted meat.", category: "Swallows & Soups", price_per_serving: 3200, min_order_quantity: 10, max_supply_limit: 120, allergens: "None of the common allergens" }),
    dish(6, { vendor_id: vendor2, title: "Asun platter", image_url: "/demo/food/asun.jpg", description: "Spicy grilled goat meat.", category: "Sides, Proteins & Extras", price_per_serving: 1800, min_order_quantity: 20, max_supply_limit: 200, allergens: "None of the common allergens" }),
    dish(7, { vendor_id: vendor2, title: "Seafood okra", image_url: "/demo/food/okra-soup.jpg", category: "Swallows & Soups", price_per_serving: 4500, min_order_quantity: 10, max_supply_limit: 60, allergens: "Fish, Shellfish, Molluscs" }),
    dish(8, { vendor_id: vendor3, title: "Pounded yam and egusi", image_url: "/demo/food/pounded-yam-egusi.jpg", category: "Swallows & Soups", price_per_serving: 3500, min_order_quantity: 10, max_supply_limit: 100, allergens: "Fish" }),
    dish(9, { vendor_id: vendor3, title: "Moi moi", image_url: "/demo/food/moi-moi.jpg", category: "Sides, Proteins & Extras", price_per_serving: 900, min_order_quantity: 20, max_supply_limit: 300, allergens: "Egg, Fish" }),
  ];
  const menu = (n: number) => menus[n - 1];

  const order_items: Row[] = [];
  const orders: Row[] = [];
  const order = (
    n: number,
    row: Row & { items: [number, number][]; day: number; time?: string },
  ) => {
    const { items, day, time, ...rest } = row;
    const id = UUID("d2000000", n);
    let headcount = 0;
    let total = 0;
    items.forEach(([dishNumber, servings], index) => {
      const item = menu(dishNumber);
      const price = Number(item.price_per_serving) * servings;
      headcount += servings;
      total += price;
      order_items.push({
        id: UUID(`d3${String(n).padStart(6, "0")}`, index + 1),
        order_id: id,
        menu_id: item.id,
        vendor_id: item.vendor_id,
        dish_name: item.title,
        headcount: servings,
        total_price: price,
        created_at: at(day - 5),
      });
    });
    const paid = rest.payment_status !== "unpaid";
    orders.push({
      id,
      vendor_id: menu(items[0][0]).vendor_id,
      headcount,
      total_price: total,
      delivery_fee: 3500,
      delivery_window: "afternoon",
      event_type: "event",
      scheduled_time: at(day, time),
      allergies: null,
      special_instructions: null,
      payment_status: "paid",
      payment_reference: paid ? `demo-${n}` : null,
      payment_paid_at: paid ? at(Math.min(day, 0) - 3, "10:42") : null,
      payment_channel: paid ? "card" : null,
      delivery_provider: "shipbubble",
      // Paid orders are booked with the courier straight after payment.
      delivery_status: paid ? "pending" : "rate_selected",
      shipbubble_order_id: paid ? `demo-ship-${n}` : null,
      shipbubble_courier_name: "Demo courier",
      shipbubble_tracking_url: null,
      created_at: at(Math.min(day, 0) - 3, "10:40"),
      ...rest,
    });
  };

  const kemiOffice = { user_id: customer, delivery_address: "12 Herbert Macaulay Way, Yaba, Lagos", delivery_latitude: 6.5016, delivery_longitude: 3.3779, delivery_distance_km: 1.2 };
  const chidiHome = { user_id: customer2, delivery_address: "Admiralty Way, Lekki Phase 1, Lagos", delivery_latitude: 6.4478, delivery_longitude: 3.4737, delivery_distance_km: 13.4 };

  order(1, { ...kemiOffice, items: [[1, 40]], day: 3, event_type: "office", status: "pending", allergies: "Two guests have a peanut allergy", special_instructions: "Label the trays “Northbridge lunch”. One tray mild spice, please." });
  order(2, { ...kemiOffice, items: [[1, 30], [2, 60]], day: 5, status: "confirmed", delivery_window: "evening" });
  order(3, { ...kemiOffice, items: [[3, 25]], day: 0, time: "11:00", status: "preparing", delivery_window: "morning", event_type: "home" });
  order(4, { ...kemiOffice, items: [[1, 20]], day: 0, time: "15:00", status: "out_for_delivery", event_type: "home" });
  order(5, { ...kemiOffice, items: [[1, 15]], day: -4, status: "delivered", event_type: "home" });
  order(6, { ...kemiOffice, items: [[2, 100]], day: -12, status: "delivered", shipbubble_courier_name: "Demo van courier" });
  order(7, { ...kemiOffice, items: [[3, 30]], day: -6, status: "cancelled" });
  order(8, { ...kemiOffice, items: [[1, 12]], day: 7, status: "pending", payment_status: "unpaid", event_type: "personal" });
  // Paid, but booking the courier failed (see /admin/logistics).
  order(9, { ...chidiHome, items: [[2, 80]], day: 2, status: "pending", delivery_window: "morning", delivery_status: "shipment_pending", shipbubble_order_id: null });
  order(10, { ...chidiHome, items: [[3, 20], [2, 50]], day: 1, status: "confirmed" });
  order(11, { ...chidiHome, items: [[1, 25]], day: -2, status: "delivered", event_type: "office" });
  order(12, { ...kemiOffice, items: [[5, 15], [6, 20]], day: -9, status: "delivered", delivery_distance_km: 12.6, shipbubble_courier_name: "Demo van courier" });

  const review = (orderNumber: number, row: Row): Row => {
    const reviewed = orders[orderNumber - 1];
    return {
      id: UUID("d4000000", orderNumber),
      order_id: reviewed.id,
      customer_id: reviewed.user_id,
      vendor_id: reviewed.vendor_id,
      is_visible: true,
      created_at: at(-1),
      ...row,
    };
  };

  const vendor_reviews: Row[] = [
    review(6, { kitchen_rating: 5, food_rating: 5, comment: "Everything arrived hot and well labelled. Guests loved the small chops." }),
    review(11, { kitchen_rating: 4, food_rating: 5, comment: "Great jollof. Delivery was about 20 minutes late." }),
    review(12, { kitchen_rating: 5, food_rating: 4, comment: null }),
  ];

  const saved_addresses: Row[] = [
    { id: UUID("d5000000", 1), user_id: customer, label: "Office", address: "12 Herbert Macaulay Way, Yaba, Lagos", latitude: 6.5016, longitude: 3.3779, place_id: null, created_at: at(-40) },
    { id: UUID("d5000000", 2), user_id: customer, label: "Home", address: "Admiralty Way, Lekki Phase 1, Lagos", latitude: 6.4478, longitude: 3.4737, place_id: null, created_at: at(-41) },
    { id: UUID("d5000000", 3), user_id: customer2, label: "Home", address: "Admiralty Way, Lekki Phase 1, Lagos", latitude: 6.4478, longitude: 3.4737, place_id: null, created_at: at(-30) },
  ];

  return {
    users,
    profiles,
    fernami_vendor_applications,
    menus,
    orders,
    order_items,
    vendor_reviews,
    saved_addresses,
    vendor_location_changes: [],
    // Kemi reported a short delivery on a delivered order (see /admin/problems).
    order_problems: [
      { id: UUID("d8000000", 1), order_id: orders[4].id, customer_id: customer, kind: "missing_items", affected_dishes: ["Party jollof rice and chicken"], details: "We ordered 15 packs of jollof and chicken but only 12 arrived. The driver said that was all he was given.", status: "open", outcome: null, resolution_note: null, resolved_by: null, resolved_at: null, created_at: at(-3, "19:40") },
    ],
    // Mama Tolu was paid for the small chops order (order 6). Orders 5 and 11
    // are still owed; Bukka Republic hasn't been paid yet (see /admin/payouts).
    kitchen_payouts: [
      { id: UUID("d9000000", 1), vendor_id: vendor, amount: Number(orders[5].total_price) - Math.round(Number(orders[5].total_price) * 0.1), paid_on: at(-10).slice(0, 10), bank_reference: "DEMO-TRF-0001", note: "Small chops for 100 guests.", recorded_by: admin, created_at: at(-10, "14:20") },
    ],
    support_requests: [
      { id: UUID("d6000000", 1), email: "kemi@example.com", subject: "Changing the delivery address", message: "Can my next order go to our Lekki office instead of Yaba?", status: "open", created_at: at(-1, "16:05") },
      { id: UUID("d6000000", 2), email: "chidi@example.com", subject: "Receipt for my order", message: "Please send a receipt with our company name on it.", status: "closed", created_at: at(-8, "09:30") },
      { id: UUID("d6000000", 3), email: "tolu@example.com", subject: "Business Name Change", message: "We are changing our name to Mama Tolu's Kitchen & Grill from next month. How do we update it on Bufer Feast?", status: "open", created_at: at(-2, "11:15") },
      { id: UUID("d6000000", 4), email: "events@example.com", subject: "Other", message: "Do you cater weddings of 300 guests in Ikeja? We have not signed up yet.", status: "open", created_at: at(0, "08:50") },
    ],
    admin_audit_logs: [
      ...[vendor, vendor2, vendor3].map((id, n) => ({ id: UUID("d7000000", n + 1), admin_user_id: admin, action: "vendor_approved", target_user_id: id, target_application_user_id: id, notes: "Vendor application approved.", metadata: {}, created_at: at(-60, "11:00") })),
      { id: UUID("d7000000", 6), admin_user_id: admin, action: "payout_recorded", target_user_id: vendor, target_application_user_id: null, notes: "Small chops for 100 guests.", metadata: { amount: Number(orders[5].total_price) - Math.round(Number(orders[5].total_price) * 0.1), paid_on: at(-10).slice(0, 10), bank_reference: "DEMO-TRF-0001" }, created_at: at(-10, "14:20") },
      { id: UUID("d7000000", 5), admin_user_id: admin, action: "support_ticket_updated", target_user_id: customer2, target_application_user_id: null, notes: "Emailed a receipt made out to Okafor & Co.", metadata: { support_request_id: UUID("d6000000", 2), change: "closed" }, created_at: at(-7, "10:05") },
      { id: UUID("d7000000", 4), admin_user_id: admin, action: "vendor_changes_requested", target_user_id: applicant2, target_application_user_id: applicant2, notes: "The ID photo is blurred. Please upload a clearer photo of the front of your ID.", metadata: { items: ["id_document"] }, created_at: at(-1, "10:20") },
    ],
  };
}
