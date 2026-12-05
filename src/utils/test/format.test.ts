import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime } from '../format';

describe('formatDate', () => {
  it('formats an ISO date in the locale, with the full year', () => {
    const expected = new Date('2026-01-15T10:00:00.000Z').toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    expect(formatDate('2026-01-15T10:00:00.000Z')).toBe(expected);
    expect(formatDate('2026-01-15T10:00:00.000Z')).toContain('2026');
  });
});

describe('formatDateTime', () => {
  it('formats an ISO date and time in the locale', () => {
    const iso = '2026-01-15T10:05:00.000Z';
    const expected = new Date(iso).toLocaleString(undefined, {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    expect(formatDateTime(iso)).toBe(expected);
    expect(formatDateTime(iso)).toContain('2026');
  });
});
