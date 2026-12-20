"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import {
  useForm,
  type FieldValues,
  type Path,
  type UseFormProps,
  type UseFormReturn,
  type FieldErrors as RhfErrors,
} from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { isFieldErrorKey, type ActionResult, type FieldErrors } from "@/lib/forms";
import { cn } from "@/lib/utils";

/**
 * Client form kit (ADR-009; 08 FORM02, FORM06–FORM08; 11 A11Y06).
 *
 * - Validation runs on blur and on submit, never while typing, so Sinhala and Tamil IME composition
 *   is never interrupted (FORM06).
 * - Every field has a visible label, a required marker, aria-invalid and aria-describedby that point
 *   at its hint and error (FORM07).
 * - On a failed submit the error summary takes focus and links to each field.
 * - The submit button is disabled while pending; the form keeps its input after a failure (FORM08).
 */
export function useAppForm<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
  options: Omit<UseFormProps<z.input<S>, unknown, z.output<S>>, "resolver" | "mode" | "reValidateMode"> = {},
): UseFormReturn<z.input<S>, unknown, z.output<S>> {
  return useForm<z.input<S>, unknown, z.output<S>>({
    ...options,
    // The resolver's generics are wider than ours; the schema is the same object either way.
    resolver: zodResolver(schema as never) as never,
    mode: "onBlur",
    reValidateMode: "onBlur",
    shouldFocusError: false,
  });
}

/** Applies server field errors (message keys) to the form so they show where client errors would. */
export function applyFieldErrors<T extends FieldValues>(
  form: UseFormReturn<T, unknown, unknown>,
  errors?: FieldErrors,
) {
  if (!errors) return;
  for (const [field, key] of Object.entries(errors)) {
    form.setError(field as Path<T>, { type: "server", message: key });
  }
}

/** One idempotency key per intended submission; rotate it after a success (FORM08, ADR-016). */
export function useIdempotencyKey(): [string, () => void] {
  const [key, setKey] = useState(() => crypto.randomUUID());
  return [key, () => setKey(crypto.randomUUID())];
}

function useFieldMessage() {
  const t = useTranslations("forms.errors");
  return (message: unknown) => t(isFieldErrorKey(message) ? message : "invalid");
}

interface TextFieldProps<T extends FieldValues> extends Omit<ComponentProps<"input">, "name" | "form"> {
  form: UseFormReturn<T, unknown, unknown>;
  name: Path<T>;
  label: string;
  hint?: string;
  required?: boolean;
}

const INPUT_CLASS =
  "tap rounded-[var(--radius-inner)] border border-surface-border bg-surface px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";

function FieldText({ id, text, tone }: { id?: string; text?: string; tone: "muted" | "danger" }) {
  if (!text) return null;
  return (
    <p id={id} className={cn("text-sm", tone === "muted" ? "text-muted" : "text-danger")}>
      {text}
    </p>
  );
}

function FieldLabel({ htmlFor, label, required }: { htmlFor: string; label: string; required?: boolean }) {
  const t = useTranslations("forms");
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {label}
      {required ? (
        <>
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
          <span className="sr-only"> ({t("required")})</span>
        </>
      ) : null}
    </label>
  );
}

export function TextField<T extends FieldValues>({
  form,
  name,
  label,
  hint,
  required,
  className,
  ...input
}: TextFieldProps<T>) {
  const message = useFieldMessage();
  const id = useId();
  const error = form.formState.errors[name]?.message;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <FieldText id={hintId} text={hint} tone="muted" />
      <input
        id={id}
        data-field={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-required={required || undefined}
        className={cn(INPUT_CLASS, error && "border-danger")}
        {...input}
        {...form.register(name)}
      />
      <FieldText id={errorId} text={error ? message(error) : undefined} tone="danger" />
    </div>
  );
}

function SummaryItem({ name, text }: { name: string; text: string }) {
  return (
    <li>
      <a
        href={`#${name}`}
        className="underline"
        onClick={(event) => {
          event.preventDefault();
          document.querySelector<HTMLElement>(`[data-field="${CSS.escape(name)}"]`)?.focus();
        }}
      >
        {text}
      </a>
    </li>
  );
}

/** Focused list of problems after a failed submit; each item moves focus to its field. */
export function ErrorSummary<T extends FieldValues>({
  errors,
  labels,
  submitCount,
  formError,
}: {
  errors: RhfErrors<T>;
  labels: Partial<Record<Path<T>, string>>;
  submitCount: number;
  formError?: string | null;
}) {
  const t = useTranslations("forms");
  const message = useFieldMessage();
  const ref = useRef<HTMLDivElement>(null);
  const entries = Object.entries(errors).filter(([, e]) => e?.message) as [Path<T>, { message?: unknown }][];
  const visible = entries.length > 0 || Boolean(formError);

  useEffect(() => {
    if (visible && submitCount > 0) ref.current?.focus();
  }, [visible, submitCount]);

  if (!visible) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" className="rounded-[var(--radius-inner)] border border-danger p-4">
      <h2 className="font-medium">{t("summaryTitle")}</h2>
      {formError ? <p className="mt-1 text-sm">{formError}</p> : null}
      {entries.length ? (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {entries.map(([name, e]) => (
            <SummaryItem key={name} name={name} text={`${labels[name] ?? name}: ${message(e.message)}`} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  const t = useTranslations("forms");
  return (
    <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
      {pending ? t("submitting") : children}
    </Button>
  );
}

/**
 * Submits through a Server Action: disables repeat submits while pending, maps server field errors onto
 * the fields and keeps the input after a failure (FORM08). `extra` carries values that are not fields,
 * such as the session-bound CSRF token (ADR-016).
 */
export function useServerAction<T extends FieldValues, R>(
  form: UseFormReturn<T, unknown, unknown>,
  action: (values: unknown) => Promise<ActionResult<R>>,
  onSuccess: (data: R) => void,
  extra: Record<string, unknown> = {},
) {
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const t = useTranslations();
  const submit = form.handleSubmit(
    (values) =>
      new Promise<void>((resolve) =>
        start(async () => {
          const result = await action({ ...(values as object), ...extra });
          if (result.ok) {
            setFormError(null);
            onSuccess(result.data);
          } else {
            applyFieldErrors(form, result.fieldErrors);
            setFormError(result.formError ?? null);
          }
          resolve();
        }),
      ),
  );
  // Message keys come from the server's allowlisted set (errors.*).
  const translated = formError ? (t as unknown as (key: string) => string)(formError) : null;
  return { submit, pending, formError: translated };
}

interface SelectFieldProps<T extends FieldValues> extends Omit<ComponentProps<"select">, "name" | "form"> {
  form: UseFormReturn<T, unknown, unknown>;
  name: Path<T>;
  label: string;
  options: { value: string; label: string }[];
}

export function SelectField<T extends FieldValues>({
  form,
  name,
  label,
  options,
  className,
  ...select
}: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} />
      <select id={id} data-field={name} className={INPUT_CLASS} {...select} {...form.register(name)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Polite status line for a completed action ("Saved."), announced by screen readers. */
export function FormNotice({ text }: { text: string | null }) {
  return (
    <p role="status" aria-live="polite" className="min-h-5 text-sm text-success">
      {text}
    </p>
  );
}

/** A form with the kit's error summary first, as every identity and onboarding form uses it. */
export function ActionForm<T extends FieldValues>({
  form,
  submit,
  labels,
  formError,
  children,
}: {
  form: UseFormReturn<T, unknown, unknown>;
  submit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  labels: Partial<Record<Path<T>, string>>;
  formError: string | null;
  children: ReactNode;
}) {
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <ErrorSummary
        errors={form.formState.errors}
        labels={labels}
        submitCount={form.formState.submitCount}
        formError={formError}
      />
      {children}
    </form>
  );
}
