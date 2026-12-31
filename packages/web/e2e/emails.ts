import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";

/** The newest email to an address, from the file the app writes them to. */
export async function emailTo(address: string, subject: string): Promise<string> {
  let text = "";
  await expect(async () => {
    const lines = (await readFile(process.env.EMAIL_OUTBOX_FILE ?? "", "utf8")).trim().split("\n");
    const messages = lines.map((line) => JSON.parse(line) as { to: string; subject: string; text: string });
    text = messages.findLast((m) => m.to === address && m.subject.includes(subject))?.text ?? "";
    expect(text).not.toBe("");
  }).toPass({ timeout: 10_000 });
  return text;
}
export const linkIn = (text: string) => /http\S+/.exec(text)?.[0] ?? "";
export const codeIn = (text: string) => /\b\d{6}\b/.exec(text)?.[0] ?? "";
