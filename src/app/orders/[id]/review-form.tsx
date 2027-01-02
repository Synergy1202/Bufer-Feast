"use client";

import { cn } from "cn";
import { Star } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { reviewOrder, type ReviewState } from "../review-actions";
import { Alert } from "@/components/ds/alert";

export function ReviewForm({
  orderId,
  kitchenName,
}: {
  orderId: string;
  kitchenName: string;
}) {
  const [kitchenRating, setKitchenRating] = useState(0);
  const [foodRating, setFoodRating] = useState(0);
  const [state, action, sending] = useActionState<ReviewState, FormData>(reviewOrder, { error: "" });
  const [comment, setComment] = useState("");

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="type-heading-s text-fg">Rate your order</h2>
      <form
        action={action}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="order_id" value={orderId} />
        <StarField
          name="kitchen_rating"
          label={`${kitchenName} and their service`}
          value={kitchenRating}
          onChange={setKitchenRating}
        />
        <StarField
          name="food_rating"
          label="The food"
          value={foodRating}
          onChange={setFoodRating}
        />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`review-${orderId}`}
            className="type-body-s-strong text-fg"
          >
            Your review (optional)
          </label>
          <textarea
            id={`review-${orderId}`}
            name="comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="What did your guests think?"
            className="type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]"
          />
          <p className="type-body-s text-fg-secondary">
            Only customers with a paid, completed order can review.
          </p>
        </div>
        {state.error && <Alert tone="danger" title="Review not saved" role="alert">{state.error}</Alert>}
        <Button
          type="submit"
          disabled={sending || kitchenRating === 0 || foodRating === 0}
          className="w-full sm:w-auto sm:self-start"
        >
          {sending ? "Sending…" : "Submit review"}
        </Button>
      </form>
    </Card>
  );
}

function StarField({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="type-body-s-strong mb-1 text-fg">{label}</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((rating) => (
          <label
            key={rating}
            className="flex size-11 cursor-pointer items-center justify-center rounded-control has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink"
          >
            <input
              type="radio"
              name={name}
              value={rating}
              checked={value === rating}
              onChange={() => onChange(rating)}
              className="sr-only"
              aria-label={`${rating} out of 5`}
            />
            <Star
              size={30}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
              className={cn(
                rating <= value
                  ? "fill-action text-action"
                  : "text-line-strong",
              )}
            />
          </label>
        ))}
      </div>
      <p className="type-body-s text-fg-secondary" aria-live="polite">
        {value === 0 ? "Choose a rating" : `${value} out of 5`}
      </p>
    </fieldset>
  );
}

export function StarRating({ value, label }: { value: number; label: string }) {
  return (
    <p className="type-body-s flex items-center gap-2 text-fg-secondary">
      <span
        className="flex"
        role="img"
        aria-label={`${label}: ${value} out of 5`}
      >
        {[1, 2, 3, 4, 5].map((rating) => (
          <Star
            key={rating}
            size={18}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className={
              rating <= value ? "fill-action text-action" : "text-line-strong"
            }
          />
        ))}
      </span>
      {label}
    </p>
  );
}
