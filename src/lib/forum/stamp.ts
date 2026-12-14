/** Australian east coast. Sydney covers NSW, Victoria, Tasmania, and the ACT. */
export const EAST_COAST_TIME_ZONE = "Australia/Sydney";

const dateOptions: Intl.DateTimeFormatOptions = {
  timeZone: EAST_COAST_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
};

const stampOptions: Intl.DateTimeFormatOptions = {
  ...dateOptions,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
};

/** Visible date counter. Time is not included. */
export function eastCoastDateLabel(date = new Date()): string {
  return new Intl.DateTimeFormat("en-AU", dateOptions).format(date);
}

/** Full stamp shown on a post after Submit. */
export function eastCoastStamp(date = new Date()): string {
  return new Intl.DateTimeFormat("en-AU", stampOptions).format(date);
}
