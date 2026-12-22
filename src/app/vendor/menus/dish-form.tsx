"use client";

import { cn } from "cn";
import { ImageUp, TriangleAlert } from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Chip } from "@/components/ds/chip";
import { SampleImage } from "@/components/ds/sample-image";
import { StatusBadge } from "@/components/ds/status-badge";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import { naira, servingsLabel } from "@/lib/menu-rules";
import { sampleFoodImage } from "@/lib/sample-images";
import { type MenuFormState, saveMenu } from "./actions";
import {
  ALLERGENS,
  CATEGORIES,
  formatAllergens,
  parseAllergens,
} from "./catalogue";

export type DishValues = {
  id: string | null;
  title: string;
  description: string;
  category: string;
  price_per_serving: number | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
  allergens: string | null;
  image_url: string | null;
  status: string | null;
};

export function DishForm({
  dish,
  savedNotice,
}: {
  dish: DishValues;
  savedNotice: "draft" | "published" | null;
}) {
  const [state, action, pending] = useActionState<MenuFormState, FormData>(
    saveMenu,
    { error: "" },
  );
  const fields = state.fields ?? {};
  const initial = parseAllergens(dish.allergens);
  const [none, setNone] = useState(initial.none);
  const [chosen, setChosen] = useState<string[]>(initial.chosen);
  const [notes, setNotes] = useState(initial.notes);
  const [title, setTitle] = useState(dish.title);
  const [price, setPrice] = useState(dish.price_per_serving?.toString() ?? "");
  const [minimum, setMinimum] = useState(
    dish.min_order_quantity?.toString() ?? "10",
  );
  const [preview, setPreview] = useState<string | null>(dish.image_url);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.error) errorRef.current?.focus();
  }, [state]);

  const saved = state.saved ?? savedNotice;
  const status = state.saved ?? dish.status ?? "draft";
  const allergens = formatAllergens(none, chosen, notes);
  const categoryOptions: string[] = [...CATEGORIES];
  if (dish.category && !categoryOptions.includes(dish.category)) {
    categoryOptions.push(dish.category);
  }

  function toggle(name: string) {
    setNone(false);
    setChosen((list) =>
      list.includes(name) ? list.filter((item) => item !== name) : [...list, name],
    );
  }

  return (
    <form
      action={action}
      onSubmit={(event) => {
        // Submit by hand so React doesn't clear the fields when saving fails.
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(event.currentTarget, submitter);
        startTransition(() => action(data));
      }}
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5">
      <input type="hidden" name="menu_id" value={dish.id ?? ""} />
      <input type="hidden" name="current_category" value={dish.category} />
      <input type="hidden" name="allergens" value={allergens} />

      <div className="flex flex-col gap-4">
        <div ref={errorRef} tabIndex={-1} className="outline-none empty:hidden">
          {state.error && (
            <Alert tone="danger" title="Not saved" role="alert">
              {state.error}
            </Alert>
          )}
          {!state.error && saved && (
            <Alert tone="success" title={saved === "published" ? "Saved and published" : "Saved as a draft"} role="status">
              {saved === "published"
                ? "Customers can order this dish from your kitchen page."
                : "Customers can't see this dish until you publish it."}
            </Alert>
          )}
        </div>

        <Card className="flex flex-col gap-4 md:p-5">
          <h2 className="type-heading-s text-fg">Basics</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Dish name"
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Party jollof rice and chicken"
              maxLength={120}
              required
              error={fields.title}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="category" className="type-body-s-strong text-fg">
                Category
              </label>
              <select
                id="category"
                name="category"
                defaultValue={dish.category}
                required
                aria-invalid={fields.category ? true : undefined}
                aria-describedby={fields.category ? "category-error" : undefined}
                className={cn(fieldBoxClasses, "type-body-m px-3.5 text-fg")}
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {fields.category && (
                <p id="category-error" className="type-body-s text-danger">
                  {fields.category}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="type-body-s-strong text-fg">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              defaultValue={dish.description}
              rows={3}
              maxLength={600}
              placeholder="What's in it, portion size, how it's packed."
              className={cn(fieldBoxClasses, "type-body-m h-auto min-h-24 px-3.5 py-3 text-fg")}
            />
          </div>
        </Card>

        <Card className="flex flex-col gap-4 md:p-5">
          <h2 className="type-heading-s text-fg">Price and order size</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <TextField
              label="Price per serving (₦)"
              name="price_per_serving"
              type="number"
              inputMode="numeric"
              min={100}
              step={1}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
              error={fields.price_per_serving}
            />
            <TextField
              label="Minimum servings"
              name="min_order_quantity"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
              required
              error={fields.min_order_quantity}
            />
            <TextField
              label="Most servings per order"
              name="max_supply_limit"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              defaultValue={dish.max_supply_limit ?? ""}
              helper="Leave empty for no limit"
              error={fields.max_supply_limit}
            />
          </div>
          <TextField
            label="Same-day order cut-off (optional)"
            name="cut_off_time"
            type="time"
            defaultValue={dish.cut_off_time?.slice(0, 5) ?? ""}
            helper="After this time each day, customers can't check out with this dish."
            className="md:max-w-[240px]"
          />
        </Card>

        <Card className="flex flex-col gap-3 md:p-5">
          <fieldset className="flex flex-col gap-3">
            <legend className="type-heading-s mb-1 text-fg">Allergens</legend>
            <p className={cn("type-body-s", fields.allergens ? "text-danger" : "text-fg-secondary")}>
              {fields.allergens ??
                "Choose every allergen in this dish. Needed before you publish. Customers see exactly what you choose here."}
            </p>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((name) => (
                <Chip
                  key={name}
                  size="compact"
                  selected={chosen.includes(name)}
                  onClick={() => toggle(name)}
                >
                  {name}
                </Chip>
              ))}
              <Chip
                size="compact"
                selected={none}
                onClick={() => {
                  setNone((value) => !value);
                  setChosen([]);
                }}
              >
                None of these
              </Chip>
            </div>
          </fieldset>
          <TextField
            label="Allergen notes (optional)"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Fried in groundnut oil; may contain traces of nuts"
            maxLength={300}
          />
        </Card>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <Card className="flex flex-col gap-3 md:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-heading-s text-fg">Customer preview</h2>
            <StatusBadge status={status === "published" ? "Published" : "Draft"} />
          </div>
          {preview ? (
            // biome-ignore lint/performance/noImgElement: local blob previews
            <img src={preview} alt="" className="aspect-[4/3] w-full rounded-card object-cover" />
          ) : (
            <SampleImage
              src={sampleFoodImage(title, dish.category)}
              alt="Sample dish photo"
              className="aspect-[4/3] w-full rounded-card object-cover"
            />
          )}
          <p className="type-body-m-strong text-fg">{title || "Dish name"}</p>
          <p className="type-body-s text-fg-secondary">
            {Number(price) > 0 ? `${naira.format(Number(price))} per serving` : "Price not set"}
            {Number(minimum) > 0 ? ` · from ${servingsLabel(Number(minimum))}` : ""}
          </p>
          <p className="type-body-s flex items-start gap-1.5 text-fg-secondary">
            {!allergens && <TriangleAlert size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden className="mt-0.5 shrink-0 text-warning" />}
            Allergens: {allergens || "None declared"}
          </p>
        </Card>

        <Card className="flex flex-col gap-2 md:p-5">
          <label htmlFor="image" className="type-body-s-strong text-fg">
            Photo
          </label>
          <label
            htmlFor="image"
            className="focus-within:focus-ring type-body-s-strong flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-line-strong bg-surface text-fg hover:bg-quiet"
          >
            <ImageUp size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            {preview ? "Replace photo" : "Choose a photo"}
          </label>
          <input
            id="image"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setPreview(file ? URL.createObjectURL(file) : dish.image_url);
            }}
          />
          <p className={cn("type-body-s", fields.image ? "text-danger" : "text-fg-secondary")}>
            {fields.image ?? "JPG, PNG or WebP, up to 5 MB."}
          </p>
        </Card>

        <Card className="flex flex-col gap-2.5 md:p-5">
          <Button type="submit" name="intent" value="publish" disabled={pending} className="w-full">
            {pending ? "Saving…" : status === "published" ? "Save changes" : "Save and publish"}
          </Button>
          <Button type="submit" name="intent" value="draft" variant="secondary" disabled={pending} className="w-full">
            {status === "published" ? "Save and unpublish" : "Save as draft"}
          </Button>
        </Card>
      </div>
    </form>
  );
}
