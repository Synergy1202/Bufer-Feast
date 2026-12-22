"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "@/components/ds/button";
import { Checkbox } from "@/components/ds/checkbox";
import { Chip } from "@/components/ds/chip";
import { fieldBoxClasses } from "@/components/ds/text-field";

export type Filters = {
  categories: string[];
  deliversOnly: boolean;
  openOnly: boolean;
  minPrice: string;
  maxPrice: string;
};

export const DEFAULT_FILTERS: Filters = {
  categories: [],
  deliversOnly: true,
  openOnly: false,
  minPrice: "",
  maxPrice: "",
};

export const CLEARED_FILTERS: Filters = {
  ...DEFAULT_FILTERS,
  deliversOnly: false,
};

export function priceBound(value: string) {
  const amount = Number(value.replace(/[^\d.]/g, ""));
  return value.trim() && Number.isFinite(amount) && amount > 0 ? amount : null;
}

/** Labels of the filters that are narrowing the results right now. */
export function activeFilterLabels(
  filters: Filters,
  canCheckDelivery: boolean,
) {
  const labels = [...filters.categories];
  if (filters.deliversOnly && canCheckDelivery) labels.push("Delivers to you");
  if (filters.openOnly) labels.push("Taking orders");
  if (
    priceBound(filters.minPrice) !== null ||
    priceBound(filters.maxPrice) !== null
  ) {
    labels.push("Price");
  }
  return labels;
}

type PanelProps = {
  filters: Filters;
  onChange: (filters: Filters) => void;
  categories: string[];
  canCheckDelivery: boolean;
};

function toggle(list: string[], value: string) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="type-body-s-strong mb-1.5 text-fg">{title}</legend>
      {children}
    </fieldset>
  );
}

function PriceFields({
  filters,
  onChange,
  idPrefix,
}: Pick<PanelProps, "filters" | "onChange"> & { idPrefix: string }) {
  return (
    <Group title="Price per serving">
      <div className="flex gap-2">
        {(["minPrice", "maxPrice"] as const).map((key) => (
          <div key={key} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label
              htmlFor={`${idPrefix}-${key}`}
              className="type-body-s-strong text-fg"
            >
              {key === "minPrice" ? "Min" : "Max"}
            </label>
            <div className={cn(fieldBoxClasses, "border-line-strong")}>
              <span aria-hidden className="type-body-m text-fg-secondary">
                ₦
              </span>
              <input
                id={`${idPrefix}-${key}`}
                inputMode="numeric"
                placeholder="Any"
                value={filters[key]}
                onChange={(event) =>
                  onChange({
                    ...filters,
                    [key]: event.target.value.replace(/[^\d]/g, ""),
                  })
                }
                className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
              />
            </div>
          </div>
        ))}
      </div>
    </Group>
  );
}

export function FilterSidebar({
  filters,
  onChange,
  categories,
  canCheckDelivery,
}: PanelProps) {
  return (
    <section aria-labelledby="filters-heading" className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 id="filters-heading" className="type-heading-m text-fg">
          Filters
        </h2>
        <button
          type="button"
          onClick={() => onChange(CLEARED_FILTERS)}
          className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
        >
          Reset
        </button>
      </div>

      {categories.length > 0 && (
        <Group title="Category">
          {categories.map((category) => (
            <Checkbox
              key={category}
              label={category}
              checked={filters.categories.includes(category)}
              onChange={() =>
                onChange({
                  ...filters,
                  categories: toggle(filters.categories, category),
                })
              }
            />
          ))}
        </Group>
      )}

      <Group title="Availability">
        <Checkbox
          label="Delivers to my address"
          checked={filters.deliversOnly && canCheckDelivery}
          disabled={!canCheckDelivery}
          onChange={() =>
            onChange({ ...filters, deliversOnly: !filters.deliversOnly })
          }
        />
        {!canCheckDelivery && (
          <p className="type-body-s -mt-1 pl-9 text-fg-secondary">
            Add your address to use this.
          </p>
        )}
        <Checkbox
          label="Taking orders now"
          checked={filters.openOnly}
          onChange={() => onChange({ ...filters, openOnly: !filters.openOnly })}
        />
      </Group>

      <PriceFields filters={filters} onChange={onChange} idPrefix="sidebar" />
    </section>
  );
}

export function FilterSheet({
  open,
  onClose,
  resultCount,
  filters,
  onChange,
  categories,
  canCheckDelivery,
}: PanelProps & {
  open: boolean;
  onClose: () => void;
  resultCount: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={onClose}
      className="mx-0 mt-auto mb-0 max-h-[90dvh] w-full max-w-none rounded-t-[20px] bg-surface p-0 text-fg backdrop:bg-ink/40"
    >
      <div className="flex flex-col gap-5 px-4 pt-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="type-heading-m text-fg">
            Filters
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange(CLEARED_FILTERS)}
              className="focus-ring type-body-s-strong flex h-11 items-center rounded-control px-2 text-fg-action hover:underline"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="focus-ring flex size-11 items-center justify-center rounded-full text-fg hover:bg-quiet"
            >
              <X size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            </button>
          </div>
        </div>

        {categories.length > 0 && (
          <Group title="Category">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Chip
                  key={category}
                  selected={filters.categories.includes(category)}
                  onClick={() =>
                    onChange({
                      ...filters,
                      categories: toggle(filters.categories, category),
                    })
                  }
                >
                  {category}
                </Chip>
              ))}
            </div>
          </Group>
        )}

        <Group title="Availability">
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={filters.deliversOnly && canCheckDelivery}
              disabled={!canCheckDelivery}
              onClick={() =>
                onChange({ ...filters, deliversOnly: !filters.deliversOnly })
              }
            >
              Delivers to my address
            </Chip>
            <Chip
              selected={filters.openOnly}
              onClick={() =>
                onChange({ ...filters, openOnly: !filters.openOnly })
              }
            >
              Taking orders now
            </Chip>
          </div>
          {!canCheckDelivery && (
            <p className="type-body-s text-fg-secondary">
              Add your address to see who delivers to you.
            </p>
          )}
        </Group>

        <PriceFields filters={filters} onChange={onChange} idPrefix="sheet" />
      </div>

      <div className="sticky bottom-0 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <Button className="w-full" onClick={onClose}>
          {resultCount === 0
            ? "No vendors match"
            : `Show ${resultCount} ${resultCount === 1 ? "vendor" : "vendors"}`}
        </Button>
      </div>
    </dialog>
  );
}
