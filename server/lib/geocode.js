/**
 * Geocode a free-text address using Google Geocoding API.
 * Set GOOGLE_MAPS_API_KEY in server/.env (same key can enable Geocoding + Maps JS on client with separate restrictions).
 */
export async function geocodeAddress(address) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key || !String(address || '').trim()) {
    return { lat: null, lng: null };
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(String(address).trim())}&key=${key}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.status !== 'OK' || !data.results?.[0]?.geometry?.location) {
      if (data.status && data.status !== 'ZERO_RESULTS') {
        console.warn(
          `Geocoding API: ${data.status}${data.error_message ? ` — ${data.error_message}` : ''}. Enable Geocoding API and billing in Google Cloud.`,
        );
      }
      return { lat: null, lng: null };
    }
    const loc = data.results[0].geometry.location;
    return { lat: loc.lat, lng: loc.lng };
  } catch (e) {
    console.warn('Geocode failed:', e.message);
    return { lat: null, lng: null };
  }
}
