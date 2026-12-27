const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_DAYS = 7;
const SECONDS_PER_MINUTE = 60;

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const shortDateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const fullFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });

/** "14:05" */
export function formatClockTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

/** "Monday, 5 January 2026 at 14:05", for tooltips. */
export function formatFullDateTime(iso: string): string {
  return fullFormat.format(new Date(iso));
}

/** "Today", "Yesterday", a weekday within the week, otherwise the date. */
export function formatDayLabel(iso: string, now: number): string {
  const days = calendarDaysBetween(new Date(iso), new Date(now));
  if (days === 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return days < WEEK_DAYS ? weekdayFormat.format(new Date(iso)) : dateFormat.format(new Date(iso));
}

/** A compact age for lists: "now", "5m", "3h", "Mon", "5 Jan". */
export function formatShortAge(iso: string, now: number): string {
  const elapsed = now - new Date(iso).getTime();
  if (elapsed < MINUTE_MS) {
    return 'now';
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)}m`;
  }
  if (elapsed < DAY_MS) {
    return `${Math.floor(elapsed / HOUR_MS)}h`;
  }
  return calendarDaysBetween(new Date(iso), new Date(now)) < WEEK_DAYS
    ? weekdayFormat.format(new Date(iso)).slice(0, 3)
    : shortDateFormat.format(new Date(iso));
}

/** "just now", "5 minutes ago", "yesterday". */
export function formatLastSeen(iso: string, now: number): string {
  const elapsed = now - new Date(iso).getTime();
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (elapsed < MINUTE_MS) {
    return 'just now';
  }
  if (elapsed < HOUR_MS) {
    return relative.format(-Math.floor(elapsed / MINUTE_MS), 'minute');
  }
  if (elapsed < DAY_MS) {
    return relative.format(-Math.floor(elapsed / HOUR_MS), 'hour');
  }
  return relative.format(-calendarDaysBetween(new Date(iso), new Date(now)), 'day');
}

/** "1:05" */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  return `${minutes}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, '0')}`;
}

export function isSameMinute(first: string, second: string): boolean {
  return (
    Math.floor(new Date(first).getTime() / MINUTE_MS) ===
    Math.floor(new Date(second).getTime() / MINUTE_MS)
  );
}

export function calendarDaysBetween(earlier: Date, later: Date): number {
  const start = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  const end = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  return Math.round((end - start) / DAY_MS);
}
