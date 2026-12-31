import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmailCodesForm } from "@/components/account/email-codes-form";
import { getSession } from "@/server/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const { name, email, twoFactorEnabled } = session.user;
  return (
    <>
      <h1 className="text-display">Settings</h1>
      <dl className="flex flex-wrap gap-x-10 gap-y-space-4">
        {[
          ["Username", name],
          ["Email", email],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1.5">
            <dt className="text-label">{label}</dt>
            <dd className="text-data break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="codes" className="flex flex-col gap-space-6 rounded-lg bg-surface p-space-4 md:p-7">
        <div className="flex flex-col gap-space-1">
          <h2 id="codes" className="text-title">
            Emailed codes are {twoFactorEnabled ? "on" : "off"}
          </h2>
          <p className="text-body text-ink-muted">
            When on, signing in also needs a 6-digit code that we send to your email.
          </p>
        </div>
        <EmailCodesForm on={twoFactorEnabled ?? false} />
      </section>
    </>
  );
}
