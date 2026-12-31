const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** `Tue`, from an ISO weekday. */
export const weekdayName = (weekday: number) => WEEKDAYS[weekday - 1] ?? "";

/** `Tue 2`: a weekday and a day of the roster. */
export const dayLabel = (weekday: number, number: number) => `${weekdayName(weekday)} ${String(number)}`;

/** `1 day`, `5 days` */
export const plural = (count: number, noun: string) => `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
