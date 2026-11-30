// Shared Google Maps JS API, Roads API, CalDAV (.ics), and Directions utilities

export const CAMPUS_DEFAULT_COORDS = {
  lat: 26.7755,
  lng: 75.8772,
  label: 'JECRC University, Jaipur',
};

export const CAMPUS_PRESET_PINS = [
  { label: 'JECRC University, Jaipur (Main Campus)', lat: 26.7755, lng: 75.8772 },
  { label: 'Placement Cell Block A', lat: 26.7751, lng: 75.8768 },
  { label: 'JECRC Auditorium / Seminar Hall', lat: 26.7762, lng: 75.8781 },
  { label: 'Central Library, JECRC', lat: 26.7759, lng: 75.8775 },
];

export function getGoogleMapsApiKey() {
  try {
    const envKey = (import.meta?.env?.VITE_GOOGLE_MAPS_API_KEY || '').trim();
    if (envKey) return envKey;
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = (localStorage.getItem('nexo_google_maps_api_key') || '').trim();
      if (stored) return stored;
    }
  } catch {}
  return '';
}

let mapsScriptPromise = null;

/**
 * Dynamically load Google Maps JS API v=weekly&loading=async for importLibrary()
 */
export function loadGoogleMapsJs(apiKey = getGoogleMapsApiKey()) {
  if (typeof window === 'undefined' || !apiKey) return Promise.resolve(null);
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (mapsScriptPromise) return mapsScriptPromise;

  mapsScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-nexo-gmaps="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.maps || null));
      existing.addEventListener('error', () => resolve(null));
      setTimeout(() => resolve(window.google?.maps || null), 3000);
      return;
    }
    const script = document.createElement('script');
    script.dataset.nexoGmaps = 'true';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google?.maps || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return mapsScriptPromise;
}

/**
 * Snap GPS coordinates to nearest road using Google Roads API (graceful GPS fallback).
 */
export async function snapToNearestRoad(lat, lng, apiKey = getGoogleMapsApiKey()) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
    return {
      lat: CAMPUS_DEFAULT_COORDS.lat,
      lng: CAMPUS_DEFAULT_COORDS.lng,
      snapped: false,
      snappedAddress: CAMPUS_DEFAULT_COORDS.label,
    };
  }

  if (apiKey) {
    try {
      const url = `https://roads.googleapis.com/v1/nearestRoads?points=${encodeURIComponent(`${numLat},${numLng}`)}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const pt = data?.snappedPoints?.[0];
        if (pt?.location) {
          const snappedLat = Number(pt.location.latitude);
          const snappedLng = Number(pt.location.longitude);
          return {
            lat: snappedLat,
            lng: snappedLng,
            placeId: pt.placeId || null,
            snapped: true,
            snappedAddress: `Snapped Road Pin (${snappedLat.toFixed(5)}, ${snappedLng.toFixed(5)})`,
          };
        }
      }
    } catch {}
  }

  return {
    lat: numLat,
    lng: numLng,
    placeId: null,
    snapped: false,
    snappedAddress: `GPS Pin (${numLat.toFixed(5)}, ${numLng.toFixed(5)})`,
  };
}

export function getGoogleMapsDirectionsUrl({ lat, lng, location = '' } = {}) {
  const dest =
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
      ? `${Number(lat)},${Number(lng)}`
      : encodeURIComponent(String(location || CAMPUS_DEFAULT_COORDS.label));
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}

export function getOpenInGoogleMapsUrl({ lat, lng, label = '' } = {}) {
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    return `https://www.google.com/maps/search/?api=1&query=${Number(lat)},${Number(lng)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label || CAMPUS_DEFAULT_COORDS.label)}`;
}

/**
 * Search a venue name using modern Google Places API (New) via Maps JS importLibrary('places')
 * when VITE_GOOGLE_MAPS_API_KEY is available, or Nominatim / campus fallback otherwise.
 */
export async function searchVenueLocation(query = '') {
  const q = String(query || '').trim();
  if (!q) return null;

  const presetMatch = CAMPUS_PRESET_PINS.find((p) =>
    p.label.toLowerCase().includes(q.toLowerCase())
  );

  const apiKey = getGoogleMapsApiKey();
  if (apiKey) {
    try {
      const gmaps = await loadGoogleMapsJs(apiKey);
      if (gmaps?.importLibrary) {
        const { Place } = await gmaps.importLibrary('places');
        if (Place?.searchByText) {
          const { places } = await Place.searchByText({
            textQuery: q,
            fields: ['displayName', 'formattedAddress', 'location'],
            maxResultCount: 1,
          });
          const first = places?.[0];
          const pLat = first?.location?.lat?.() ?? first?.location?.lat;
          const pLng = first?.location?.lng?.() ?? first?.location?.lng;
          if (Number.isFinite(pLat) && Number.isFinite(pLng)) {
            return {
              lat: Number(pLat),
              lng: Number(pLng),
              label: first.formattedAddress || first.displayName || q,
            };
          }
        }
      }
    } catch {}
  }

  if (presetMatch) {
    return { lat: presetMatch.lat, lng: presetMatch.lng, label: presetMatch.label };
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
    );
    if (res.ok) {
      const arr = await res.json();
      const hit = arr?.[0];
      if (hit && Number.isFinite(Number(hit.lat)) && Number.isFinite(Number(hit.lon))) {
        return {
          lat: Number(hit.lat),
          lng: Number(hit.lon),
          label: hit.display_name || q,
        };
      }
    }
  } catch {}

  return null;
}

export function getOpenStreetMapEmbedUrl(lat, lng, delta = 0.005) {
  const nLat = Number(lat) || CAMPUS_DEFAULT_COORDS.lat;
  const nLng = Number(lng) || CAMPUS_DEFAULT_COORDS.lng;
  const bbox = [
    (nLng - delta).toFixed(5),
    (nLat - delta).toFixed(5),
    (nLng + delta).toFixed(5),
    (nLat + delta).toFixed(5),
  ].join('%2C');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${nLat.toFixed(5)}%2C${nLng.toFixed(5)}`;
}

function formatIcsUtc(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return formatIcsUtc(new Date());
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function escapeIcsText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generate an RFC 5545 compliant .ics CalDAV calendar file for an Event.
 */
export function generateCaldavIcs({
  uid,
  title = 'Nexo Event',
  date,
  time = '18:00',
  durationMins = 60,
  location = 'Online / Remote',
  description = '',
  lat = null,
  lng = null,
} = {}) {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : new Date().toISOString().slice(0, 10);
  const safeTime = /^\d{2}:\d{2}$/.test(time || '') ? time : '18:00';
  const [y, m, d] = safeDate.split('-').map(Number);
  const [hh, mm] = safeTime.split(':').map(Number);
  const start = new Date(y, m - 1, d, hh, mm, 0, 0);
  const end = new Date(start.getTime() + (Number(durationMins) || 60) * 60000);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nexo Workspace//CalDAV Event Export//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid || `nexo-${Date.now()}@nexo.local`}`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(location)}`,
  ];

  if (description) {
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  }
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    lines.push(`GEO:${Number(lat).toFixed(6)};${Number(lng).toFixed(6)}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadCaldavIcs(eventObj = {}) {
  const icsContent = generateCaldavIcs(eventObj);
  const slug = String(eventObj.title || 'nexo-event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'nexo-event';

  if (typeof window === 'undefined') return icsContent;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return icsContent;
}
