import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

interface AccountFormProps {
  title: string;
  intro?: ReactNode;
  onSubmit?: ComponentProps<"form">["onSubmit"];
  children?: ReactNode;
}

const card = "flex flex-col gap-space-6 rounded-lg bg-surface p-space-6 sm:p-space-8";

/** The card every account page is built from. A form when it has something to send. */
export function AccountForm({ title, intro, onSubmit, children }: AccountFormProps) {
  const content = (
    <>
      <h1 className="text-display">{title}</h1>
      {intro && <p className="text-body text-ink-muted">{intro}</p>}
      {children}
    </>
  );
  // "post" keeps passwords out of the address if the form is sent before scripts load.
  return onSubmit ? (
    <form method="post" onSubmit={onSubmit} className={card}>
      {content}
    </form>
  ) : (
    <section className={card}>{content}</section>
  );
}

interface FieldProps extends Omit<ComponentProps<"input">, "id" | "className"> {
  name: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  code?: boolean;
}

export function Field({ name, label, hint, error, code = false, ...input }: FieldProps) {
  const note = error ?? hint;
  return (
    <div className="flex flex-col gap-space-2">
      <label htmlFor={name} className="text-label">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${name}-note` : undefined}
        className={`w-full rounded-md border bg-ground px-space-4 ${error ? "border-danger" : "border-line"} ${
          code ? "text-data-lg min-h-16 text-center tracking-[0.3em]" : "text-body min-h-12"
        }`}
        {...input}
      />
      {note && (
        <p id={`${name}-note`} role={error ? "alert" : undefined} className={`text-body ${error ? "text-danger" : "text-ink-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="text-body-strong min-h-12 cursor-pointer rounded-md bg-accent px-space-6 text-on-accent disabled:cursor-default disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function FormLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-body inline-flex min-h-11 items-center text-ink-muted hover:text-ink">
      {children}
    </Link>
  );
}
