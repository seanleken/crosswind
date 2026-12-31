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
