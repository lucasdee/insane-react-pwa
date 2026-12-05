/** A date from the API (ISO string) in the user's locale, e.g. "26 November 2026". */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** A date and time (ISO string) in the user's locale, e.g. "26 November 2026 at 14:05". */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' });
