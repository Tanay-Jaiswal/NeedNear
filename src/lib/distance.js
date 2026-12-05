// Straight-line distance between two points on Earth, using the Haversine formula.
// Good enough for "how far is this need from me" in one city. It ignores roads,
// so the real travel distance is usually longer.

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

// a and b are { lat, lng } in degrees. Returns kilometres.
export function haversineKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// true if `point` is within maxKm of `origin`. maxKm null/undefined = no limit.
export function isWithinKm(origin, point, maxKm) {
  if (maxKm === null || maxKm === undefined) return true;
  return haversineKm(origin, point) <= maxKm;
}

// "350 m" under 1 km, otherwise "2.4 km".
export function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}
