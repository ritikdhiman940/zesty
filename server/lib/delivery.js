/**
 * Heuristic ETA: base prep + distance factor + small randomness (not real ML).
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return 5;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function predictEtaMinutes({ userLat, userLng, restaurant, queueLoad = 0 }) {
  const rLat = restaurant?.geo_lat;
  const rLng = restaurant?.geo_lng;
  const dist = haversineKm(userLat, userLng, rLat, rLng);
  const base = 20;
  const perKm = 2.2;
  const load = Math.min(25, Math.max(0, queueLoad));
  const raw = base + dist * perKm + load + Math.random() * 6;
  return Math.max(12, Math.min(90, Math.round(raw)));
}

export { haversineKm };
