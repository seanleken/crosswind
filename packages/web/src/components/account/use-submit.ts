"use client";

import { useState, type SubmitEvent } from "react";

export const TOO_MANY = "Too many attempts. Wait a few minutes, then try again.";
export const FAILED = "Something went wrong. Try again.";

/** Runs a form's request. `send` returns what went wrong, or nothing. */
export function useSubmit(send: (value: (field: string) => string) => Promise<string | undefined>) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const run = async (form: HTMLFormElement) => {
    const data = new FormData(form);
    setPending(true);
    setError(undefined);
    try {
      setError(
        await send((field) => {
          const value = data.get(field);
          return typeof value === "string" ? value : "";
        }),
      );
    } catch {
      setError(FAILED);
    } finally {
      setPending(false);
    }
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(event.currentTarget);
  };
  return { error, setError, pending, onSubmit };
}
