import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng, RouteOption } from '@crumb/core';

/** Google/OSRM encoded polyline (precision 5) → points. */
export function decodePolyline(str: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  while (i < str.length) {
    for (const axis of [0, 1]) {
      let shift = 0;
      let result = 0;
      let b: number;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += d;
      else lng += d;
    }
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

/** The loop drawn on real streets, on a calm light basemap. */
export function RouteMap({ route }: { route: RouteOption }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!el.current) return;
    const pts = route.polyline
      ? decodePolyline(route.polyline)
      : [route.origin, ...route.waypoints, route.origin];
    const map = L.map(el.current, { zoomControl: false, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);
    const line = L.polyline(
      pts.map((p) => [p.lat, p.lng] as [number, number]),
      {
        color: '#1d5fd6',
        weight: 5,
        opacity: 0.9,
        lineJoin: 'round',
        dashArray: route.polyline ? undefined : '2 10',
      },
    ).addTo(map);
    L.circleMarker([route.origin.lat, route.origin.lng], {
      radius: 7,
      color: '#fff',
      weight: 3,
      fillColor: '#1b1d1f',
      fillOpacity: 1,
    })
      .bindTooltip('You', { permanent: false })
      .addTo(map);
    map.fitBounds(line.getBounds(), { padding: [18, 18] });
    return () => {
      map.remove();
    };
  }, [route]);

  return (
    <div
      ref={el}
      role="img"
      aria-label={`Map of ${route.label}, about ${route.distanceKm} km`}
      className="crumb-map h-52 w-full overflow-hidden rounded-control bg-surface-2"
    />
  );
}
