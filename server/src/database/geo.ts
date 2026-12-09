/**
 * Spatial conventions (see doc/database.md → "Spatial data"):
 * - Columns are `POINT NOT NULL SRID 0` with x = longitude, y = latitude.
 *   This matches what Sequelize writes (ST_GeomFromText without SRID) and keeps
 *   the column SRID-restricted, so MySQL can use the SPATIAL index.
 * - Exact distances use ST_Distance_Sphere (metres). Radius search first narrows
 *   candidates with an indexed bounding box, then filters by true distance.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

/** GeoJSON Point as Sequelize reads and writes it: coordinates = [lng, lat]. */
export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number];
}

const EARTH_KM_PER_DEGREE_LAT = 111.32;

export function isValidLatLng({ lat, lng }: LatLng): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function toPoint(position: LatLng): GeoPoint {
  if (!isValidLatLng(position)) {
    throw new RangeError(`Invalid coordinates: lat=${position.lat}, lng=${position.lng}`);
  }
  return { type: 'Point', coordinates: [position.lng, position.lat] };
}

export function fromPoint(point: GeoPoint): LatLng {
  const [lng, lat] = point.coordinates;
  return { lat, lng };
}

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * Degree box that fully contains a circle of `radiusKm` around `center`.
 * Used as an index-friendly prefilter before the exact distance check.
 * Accurate away from the poles and the antimeridian, which holds for Bangladesh.
 */
export function boundingBox(center: LatLng, radiusKm: number): BoundingBox {
  if (!(radiusKm > 0)) throw new RangeError('radiusKm must be positive');
  const latDelta = radiusKm / EARTH_KM_PER_DEGREE_LAT;
  const lngDelta = radiusKm / (EARTH_KM_PER_DEGREE_LAT * Math.cos((center.lat * Math.PI) / 180));
  return {
    minLat: center.lat - latDelta,
    maxLat: center.lat + latDelta,
    minLng: center.lng - lngDelta,
    maxLng: center.lng + lngDelta,
  };
}

/** WKT polygon (x = lng, y = lat) for MBRContains(ST_GeomFromText(?), location). */
export function boundingBoxWkt(box: BoundingBox): string {
  const { minLat, maxLat, minLng, maxLng } = box;
  return (
    `POLYGON((${minLng} ${minLat}, ${maxLng} ${minLat}, ${maxLng} ${maxLat}, ` +
    `${minLng} ${maxLat}, ${minLng} ${minLat}))`
  );
}

const EARTH_RADIUS_KM = 6371.0088;

/** Great-circle distance in kilometers between two coordinates. */
export function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return Number((2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))).toFixed(2));
}

/**
 * Coarsens coordinates to ~1.1km grid precision so donor home locations are
 * never exposed in public search results or map pins.
 */
export function anonymizeLocation(position: LatLng): LatLng {
  return {
    lat: Math.round(position.lat * 100) / 100,
    lng: Math.round(position.lng * 100) / 100,
  };
}
