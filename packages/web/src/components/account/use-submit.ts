"use client";

import { useState, type SubmitEvent } from "react";

export const TOO_MANY = "Too many attempts. Wait a few minutes, then try again.";
export const FAILED = "Something went wrong. Try again.";

/** Runs one request at a time. `send` returns what went wrong, or nothing. */
export function useRequest() {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const run = async (send: () => Promise<string | undefined>) => {
    setPending(true);
    setError(undefined);
    try {
      setError(await send());
    } catch {
      // The network failed, so there is no answer to explain.
      setError(FAILED);
    } finally {
      setPending(false);
    }
  };
  return { error, pending, run };
}

/** Runs a form's request. */
export function useSubmit(send: (value: (field: string) => string) => Promise<string | undefined>) {
  const { error, pending, run } = useRequest();

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() =>
      send((field) => {
        const value = data.get(field);
        return typeof value === "string" ? value : "";
      }),
    );
  };
  return { error, pending, run, onSubmit };
}
