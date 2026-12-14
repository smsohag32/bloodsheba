import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merges Tailwind utility classes while resolving conflicting utilities deterministically. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Formats integer counts with locale-aware grouping for tables and KPI readouts. */
export function formatNumber(value: number, locale = 'en-US'): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** Formats an ISO date string into a concise human-readable local date. */
export function formatDate(value: string | Date | null | undefined, locale = 'en-US'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/** Formats an ISO timestamp with date and time for emergency deadlines and audit logs. */
export function formatDateTime(value: string | Date | null | undefined, locale = 'en-US'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Extracts a readable message from RTK Query / backend API error envelopes. */
export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (!err || typeof err !== 'object') return fallback;
  const candidate = err as {
    data?: { error?: { message?: string }; message?: string };
    message?: string;
  };
  return candidate.data?.error?.message ?? candidate.data?.message ?? candidate.message ?? fallback;
}
