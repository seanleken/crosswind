import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex flex-col gap-space-8 px-space-6 py-10 md:px-space-12">
      <h1 className="text-display">Crosswind</h1>
      <p className="text-body text-ink-muted">
        Realistic airline pilot rosters for flight simulator pilots.
      </p>
      <div className="flex flex-wrap items-center gap-space-6">
        <Link
          href="/generate"
          className="text-body-strong inline-flex min-h-12 items-center rounded-md bg-accent px-space-6 text-on-accent"
        >
          New roster
        </Link>
        <Link href="/health" className="text-body inline-flex min-h-11 items-center text-ink-muted underline">
          System health
        </Link>
      </div>
    </main>
  );
}
