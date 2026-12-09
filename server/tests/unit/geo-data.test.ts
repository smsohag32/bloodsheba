import { describe, expect, it } from 'vitest';
import { BANGLADESH_DIVISIONS } from '../../src/database/seeders/data/bangladesh-geo.js';

const BENGALI_SCRIPT = /^[ঀ-৿\s]+$/;

describe('Bangladesh geo reference data', () => {
  const districts = BANGLADESH_DIVISIONS.flatMap((d) => d.districts);

  it('has 8 divisions and 64 districts', () => {
    expect(BANGLADESH_DIVISIONS).toHaveLength(8);
    expect(districts).toHaveLength(64);
  });

  it('has the expected number of districts per division', () => {
    const counts = Object.fromEntries(BANGLADESH_DIVISIONS.map((d) => [d.en, d.districts.length]));
    expect(counts).toEqual({
      Barishal: 6,
      Chattogram: 11,
      Dhaka: 13,
      Khulna: 10,
      Mymensingh: 4,
      Rajshahi: 8,
      Rangpur: 8,
      Sylhet: 4,
    });
  });

  it('has unique English names for divisions and districts', () => {
    expect(new Set(BANGLADESH_DIVISIONS.map((d) => d.en)).size).toBe(8);
    expect(new Set(districts.map((d) => d.en)).size).toBe(64);
  });

  it('writes every Bengali name in Bengali script', () => {
    for (const item of [...BANGLADESH_DIVISIONS, ...districts]) {
      expect(item.bn, item.en).toMatch(BENGALI_SCRIPT);
    }
  });
});
