import { describe, expect, it } from 'vitest';
import { boundingBox, boundingBoxWkt, fromPoint, isValidLatLng, toPoint } from '../../src/database/geo.js';

const dhaka = { lat: 23.8103, lng: 90.4125 };

describe('geo helpers', () => {
  it('converts lat/lng to a GeoJSON point in [lng, lat] order and back', () => {
    const point = toPoint(dhaka);
    expect(point).toEqual({ type: 'Point', coordinates: [90.4125, 23.8103] });
    expect(fromPoint(point)).toEqual(dhaka);
  });

  it('rejects out-of-range or non-numeric coordinates', () => {
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: 0, lng: 181 })).toBe(false);
    expect(isValidLatLng({ lat: Number.NaN, lng: 0 })).toBe(false);
    expect(() => toPoint({ lat: 100, lng: 90 })).toThrow(RangeError);
  });

  it('builds a bounding box that contains the full radius', () => {
    const box = boundingBox(dhaka, 10);
    // 10 km ≈ 0.0898° of latitude everywhere
    expect(box.maxLat - dhaka.lat).toBeCloseTo(0.0898, 3);
    // Longitude degrees are shorter at 23.8°N, so the box is wider in longitude
    expect(box.maxLng - dhaka.lng).toBeGreaterThan(box.maxLat - dhaka.lat);
    expect(box.minLat).toBeLessThan(dhaka.lat);
    expect(box.minLng).toBeLessThan(dhaka.lng);
  });

  it('rejects non-positive radius', () => {
    expect(() => boundingBox(dhaka, 0)).toThrow(RangeError);
  });

  it('renders a closed WKT polygon with x = lng, y = lat', () => {
    const wkt = boundingBoxWkt({ minLat: 1, maxLat: 2, minLng: 10, maxLng: 20 });
    expect(wkt).toBe('POLYGON((10 1, 20 1, 20 2, 10 2, 10 1))');
  });
});
