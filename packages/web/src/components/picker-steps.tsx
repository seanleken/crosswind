import Link from "next/link";

interface PickerStep {
  title: string;
  /** The choice made, once there is one. */
  answer: string | undefined;
  /** Where to change it. Undefined until it is answered. */
  href: string | undefined;
  current: boolean;
}

const pill = "text-body inline-flex min-h-11 items-center gap-space-2 rounded-pill border px-space-4";

/** The numbered steps across the top of the picker. Answered steps link back to themselves. */
export function PickerSteps({ steps }: { steps: PickerStep[] }) {
  return (
    <nav aria-label="Steps">
      <ol className="flex flex-wrap gap-space-2">
        {steps.map(({ title, answer, href, current }, i) => {
          const content = (
            <>
              <span className="text-data-sm text-ink-muted">{i + 1}</span>
              {title}
              {answer && !current && <span className="text-data font-medium">{answer}</span>}
            </>
          );
          return (
            <li key={title}>
              {current ? (
                <span aria-current="step" className={`${pill} border-accent bg-surface-raised`}>
                  {content}
                </span>
              ) : href ? (
                <Link href={href} className={`${pill} border-transparent bg-surface hover:bg-surface-raised`}>
                  {content}
                </Link>
              ) : (
                <span className={`${pill} border-line text-ink-muted`}>{content}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
