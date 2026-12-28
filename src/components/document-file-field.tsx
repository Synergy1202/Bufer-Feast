"use client";

import { cn } from "cn";
import { Check, TriangleAlert, Upload } from "lucide-react";
import { useRef, useState } from "react";

const DOCUMENT_TYPES =
  ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

/** The server refuses documents over 10 MB (see signup/actions.ts and vendor/pending/actions.ts). */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * A file picker shown as an upload box, then as the chosen file with a
 * Replace link. The real input stays in the form (visually hidden) so the
 * browser's own validation and FormData still work.
 *
 * `flagged` replaces the empty upload box with the file an admin asked to
 * have sent again (the V05 "Application needs changes" screen).
 */
export function FileField({
  id,
  label,
  helper,
  required = true,
  flagged,
}: {
  id: string;
  label: string;
  helper?: string;
  required?: boolean;
  flagged?: { title: string; detail: string };
}) {
  const [file, setFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tooBig = Boolean(file && file.size > MAX_DOCUMENT_BYTES);

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="type-body-s-strong text-fg">
        {label}
      </span>
      <label htmlFor={id} className="block cursor-pointer">
        <input
          id={id}
          name={id}
          type="file"
          ref={inputRef}
          required={required}
          accept={DOCUMENT_TYPES}
          aria-labelledby={`${id}-label`}
          aria-describedby={helper ? `${id}-help` : undefined}
          className="peer sr-only"
          onChange={(event) => {
            const chosen = event.currentTarget.files?.[0] ?? null;
            event.currentTarget.setCustomValidity(
              chosen && chosen.size > MAX_DOCUMENT_BYTES
                ? "This file is larger than 10 MB. Choose a smaller file."
                : "",
            );
            setFile(chosen);
          }}
        />
        {file ? (
          <span
            className={cn(
              "peer-focus-visible:focus-ring flex items-center gap-3 rounded-control border bg-surface p-4",
              tooBig ? "border-danger" : "border-success",
            )}
          >
            {tooBig ? (
              <TriangleAlert size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden className="shrink-0 text-danger" />
            ) : (
              <Check size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden className="shrink-0 text-success" />
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="type-body-m-strong truncate text-fg">{file.name}</span>
              <span className={cn("type-body-s", tooBig ? "text-danger" : "text-fg-secondary")}>
                {tooBig
                  ? "Larger than 10 MB. Choose a smaller file."
                  : `${fileSize(file.size)} · ${flagged ? "sent when you resubmit" : "sent with your application"}`}
              </span>
            </span>
            <span className="type-body-s-strong shrink-0 text-fg-action">Replace</span>
          </span>
        ) : flagged ? (
          <span className="peer-focus-visible:focus-ring flex items-center gap-3 rounded-control border border-danger bg-surface p-4">
            <TriangleAlert size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden className="shrink-0 text-danger" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="type-body-m-strong text-fg">{flagged.title}</span>
              <span className="type-body-s text-danger">{flagged.detail}</span>
            </span>
            <span className="type-body-s-strong shrink-0 text-fg-action">Replace</span>
          </span>
        ) : (
          <span className="peer-focus-visible:focus-ring flex items-center gap-3 rounded-control border border-line-strong border-dashed bg-surface p-4 text-fg-secondary hover:bg-quiet">
            <Upload size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden className="shrink-0" />
            <span className="type-body-s">
              <span className="font-semibold text-fg">Choose a file</span> ·
              PDF, JPG or PNG · up to 10 MB
            </span>
          </span>
        )}
      </label>
      {!required && file && (
        <button type="button" className="self-start type-body-s-strong text-fg-action underline" onClick={() => {
          const input = inputRef.current;
          if (input) {
            input.value = "";
            input.setCustomValidity("");
          }
          setFile(null);
        }}>
          Remove file
        </button>
      )}
      {helper && (
        <p id={`${id}-help`} className="type-body-s text-fg-secondary">
          {helper}
        </p>
      )}
    </div>
  );
}

