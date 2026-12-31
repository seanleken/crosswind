import type { Minute } from "./clock.ts";

export interface Period {
  start: Minute;
  end: Minute;
}

/** The most time spent inside the periods in any window of this length. Periods are in order and never overlap. */
export function busiestWindow(periods: readonly Period[], windowMinutes: number): number {
  // The total only peaks when a window starts as a period starts or ends as one ends.
  const starts = periods.flatMap((p) => [p.start, p.end - windowMinutes]);
  return Math.max(0, ...starts.map((start) => overlap(periods, start, start + windowMinutes)));
}

function overlap(periods: readonly Period[], from: Minute, to: Minute): number {
  return periods.reduce((sum, p) => sum + Math.max(0, Math.min(p.end, to) - Math.max(p.start, from)), 0);
}

/**
 * The longest unbroken time free of duty in the window that ends as duty `index` begins.
 * Time before the first duty counts as free.
 */
export function longestRestBefore(duties: readonly Period[], index: number, windowMinutes: number): number {
  const report = duties[index]?.start;
  if (report === undefined) throw new RangeError(`No duty ${String(index)}`);
  let freeFrom = report - windowMinutes;
  let longest = 0;
  for (const duty of duties.slice(0, index)) {
    longest = Math.max(longest, duty.start - freeFrom);
    freeFrom = Math.max(freeFrom, duty.end);
  }
  return Math.max(longest, report - freeFrom);
}
