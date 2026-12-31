import { appendFile } from "node:fs/promises";
import { Resend } from "resend";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Everything that sends email takes one of these, so tests never send any. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

/** For tests: keeps messages in memory so a test can read codes and links from them. */
export class FakeEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }

  latestTo(address: string): EmailMessage | undefined {
    return this.sent.findLast((message) => message.to === address);
  }
}

/** For local development: prints messages to the terminal. */
export class ConsoleEmailSender implements EmailSender {
  send({ to, subject, text }: EmailMessage): Promise<void> {
    console.info(`\n--- Email to ${to}: ${subject}\n${text}\n---\n`);
    return Promise.resolve();
  }
}

/** For end-to-end tests: adds each message to a file, one JSON object per line. */
export class FileEmailSender implements EmailSender {
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
  }

  send(message: EmailMessage): Promise<void> {
    return appendFile(this.path, `${JSON.stringify(message)}\n`);
  }
}

export class ResendEmailSender implements EmailSender {
  private readonly client: Resend;
  private readonly from: string;

  constructor(apiKey: string, from: string) {
    this.client = new Resend(apiKey);
    this.from = from;
  }

  async send(message: EmailMessage): Promise<void> {
    const { error } = await this.client.emails.send({ from: this.from, ...message });
    // The message itself is left out: it may hold a code or a link.
    if (error) throw new Error(`Resend refused an email: ${error.name}: ${error.message}`);
  }
}
