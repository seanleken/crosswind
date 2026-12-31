import { ConsoleEmailSender, FileEmailSender, ResendEmailSender, type EmailSender } from "./sender";

export interface EmailSettings {
  NODE_ENV?: string | undefined;
  RESEND_API_KEY?: string | undefined;
  EMAIL_FROM?: string | undefined;
  EMAIL_OUTBOX_FILE?: string | undefined;
}

export function createEmailSender(settings: EmailSettings): EmailSender {
  const { NODE_ENV, RESEND_API_KEY, EMAIL_FROM, EMAIL_OUTBOX_FILE } = settings;
  if (EMAIL_OUTBOX_FILE) return new FileEmailSender(EMAIL_OUTBOX_FILE);
  if (RESEND_API_KEY && EMAIL_FROM) return new ResendEmailSender(RESEND_API_KEY, EMAIL_FROM);
  // Printing codes and links is only safe on a developer's own machine.
  if (NODE_ENV === "development") return new ConsoleEmailSender();
  throw new Error("Set RESEND_API_KEY and EMAIL_FROM to send email");
}
