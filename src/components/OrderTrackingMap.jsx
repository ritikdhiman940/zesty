import { useEffect, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';

/**
 * Live route preview using Google Maps Embed API (Directions).
 * Enable in Google Cloud: Maps Embed API + Geocoding API (server saves lat/lng on orders).
 */
function MapsSetupHelp() {
  return (
    <ul className="mt-3 space-y-1.5 text-xs text-slate-400 list-disc list-inside">
      <li>
        Set <code className="text-[0.65rem] bg-dark-900 px-1 rounded">GOOGLE_MAPS_API_KEY</code> in{' '}
        <code className="text-[0.65rem] bg-dark-900 px-1 rounded">server/.env</code> (or{' '}
        <code className="text-[0.65rem] bg-dark-900 px-1 rounded">VITE_GOOGLE_MAPS_API_KEY</code> in root{' '}
        <code className="text-[0.65rem] bg-dark-900 px-1 rounded">.env</code>)
      </li>
      <li>Enable <strong className="text-slate-300">Maps Embed API</strong> and <strong className="text-slate-300">Geocoding API</strong> in Google Cloud</li>
      <li>Turn on billing for the project</li>
      <li>
        Restrict the browser key by HTTP referrer:{' '}
        <code className="text-[0.65rem] bg-dark-900 px-1 rounded">http://localhost:5173/*</code>
      </li>
      <li>Restart Vite after changing env (<code className="text-[0.65rem] bg-dark-900 px-1 rounded">npm run dev:all</code>)</li>
    </ul>
  );
}

export default function OrderTrackingMap({
  restaurantLat,
  restaurantLng,
  deliveryLat,
  deliveryLng,
  courierLat,
  courierLng,
  deliveryAddress = '',
  restaurantName = '',
}) {
  const envKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [mapsKey, setMapsKey] = useState(envKey);
  const [keyLoading, setKeyLoading] = useState(!envKey);

  useEffect(() => {
    if (envKey) {
      setMapsKey(envKey);
      setKeyLoading(false);
      return undefined;
    }
    let cancelled = false;
    setKeyLoading(true);
    fetch('/api/config/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.googleMapsApiKey) setMapsKey(data.googleMapsApiKey);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setKeyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [envKey]);

  if (keyLoading) {
    return (
      <div className="rounded-xl border border-dark-border bg-dark-900 p-8 text-center text-sm text-slate-400">
        Loading map…
      </div>
    );
  }

  if (!mapsKey) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <p className="font-semibold flex items-center gap-2">
          <MapPin size={16} /> Google Maps API key missing
        </p>
        <MapsSetupHelp />
      </div>
    );
  }

  const hasRoute =
    Number.isFinite(Number(restaurantLat)) &&
    Number.isFinite(Number(restaurantLng)) &&
    Number.isFinite(Number(deliveryLat)) &&
    Number.isFinite(Number(deliveryLng));

  const cLat = Number(courierLat);
  const cLng = Number(courierLng);
  const hasCourier = Number.isFinite(cLat) && Number.isFinite(cLng);

  let src;
  let mode = 'route';
  if (hasRoute) {
    const o = `${Number(restaurantLat)},${Number(restaurantLng)}`;
    const d = `${Number(deliveryLat)},${Number(deliveryLng)}`;
    const waypointQs = hasCourier ? `&waypoints=${encodeURIComponent(`${cLat},${cLng}`)}` : '';
    src = `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(mapsKey)}&origin=${o}&destination=${d}${waypointQs}&mode=driving`;
  } else if (deliveryAddress?.trim()) {
    mode = 'place';
    const q = encodeURIComponent(deliveryAddress.trim());
    src = `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${q}`;
  } else if (Number.isFinite(Number(deliveryLat)) && Number.isFinite(Number(deliveryLng))) {
    mode = 'place';
    const q = `${Number(deliveryLat)},${Number(deliveryLng)}`;
    src = `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapsKey)}&q=${encodeURIComponent(q)}`;
  } else {
    return (
      <div className="rounded-xl border border-dark-border bg-dark-900 p-4 text-sm text-slate-400">
        <p>No map coordinates yet. Place an order with a delivery address, or open the link below.</p>
        <MapsSetupHelp />
      </div>
    );
  }

  const externalUrl = hasRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${Number(restaurantLat)},${Number(restaurantLng)}&destination=${Number(deliveryLat)},${Number(deliveryLng)}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(deliveryAddress || `${deliveryLat},${deliveryLng}`)}`;

  return (
    <div className="rounded-xl overflow-hidden border border-dark-border bg-dark-900 shadow-lg">
      <iframe
        title={mode === 'route' ? 'Delivery route' : 'Delivery location'}
        width="100%"
        height="380"
        style={{ border: 0, display: 'block', minHeight: 280 }}
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        src={src}
      />
      <div className="px-3 py-2 border-t border-dark-border flex flex-wrap items-center justify-between gap-2">
        {!hasRoute && restaurantName && (
          <p className="text-xs text-slate-500">
            Delivery pin only — add restaurant <code className="text-[0.65rem]">geo_lat</code> /{' '}
            <code className="text-[0.65rem]">geo_lng</code> for full route.
          </p>
        )}
        {hasRoute && hasCourier && (
          <p className="text-xs text-emerald-400/90">Courier shown as route waypoint.</p>
        )}
        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline ml-auto"
        >
          Open in Google Maps <ExternalLink size={12} />
        </a>
      </div>
      <p className="text-[0.65rem] text-slate-600 px-3 pb-2">
        If the map is blank, enable Maps Embed API and set referrer to this site in Google Cloud Console.
      </p>
    </div>
  );
}
