import { PHONE_E164 } from '../modules/users/user.model.js';

const BD_LOCAL = /^01[3-9]\d{8}$/;
const BD_NO_PLUS = /^8801[3-9]\d{8}$/;

/**
 * Normalizes Bangladesh local formats (017..., 88017...) and standard E.164
 * numbers into strict E.164 (+88017...). Returns null if invalid.
 */
export function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  if (!cleaned) return null;

  let candidate = cleaned;
  if (BD_LOCAL.test(cleaned)) {
    candidate = `+88${cleaned}`;
  } else if (BD_NO_PLUS.test(cleaned)) {
    candidate = `+${cleaned}`;
  }

  return PHONE_E164.test(candidate) ? candidate : null;
}

/** Masks a phone number for public display, e.g. +8801712345678 -> +88017****5678. */
export function maskPhone(phone: string): string {
  if (phone.length <= 6) return '****';
  const head = phone.slice(0, Math.min(6, phone.length - 4));
  const tail = phone.slice(-4);
  return `${head}****${tail}`;
}
