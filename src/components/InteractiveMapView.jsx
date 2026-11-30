import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import {
  CAMPUS_DEFAULT_COORDS,
  getGoogleMapsApiKey,
  getOpenStreetMapEmbedUrl,
  loadGoogleMapsJs,
} from '../utils/mapsAndCaldav';

/**
 * Interactive Map renderer:
 * - Uses modern Google Maps JS API (`importLibrary('maps')` + `AdvancedMarkerElement`)
 *   when `VITE_GOOGLE_MAPS_API_KEY` is configured.
 * - Falls back seamlessly to OpenStreetMap iframe when no API key is present.
 */
export default function InteractiveMapView({
  lat = CAMPUS_DEFAULT_COORDS.lat,
  lng = CAMPUS_DEFAULT_COORDS.lng,
  label = CAMPUS_DEFAULT_COORDS.label,
  interactive = false,
  onPickCoordinates,
  heightClass = 'h-44',
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const apiKey = getGoogleMapsApiKey();
  const [gmapsReady, setGmapsReady] = useState(false);

  const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : CAMPUS_DEFAULT_COORDS.lat;
  const safeLng = Number.isFinite(Number(lng)) ? Number(lng) : CAMPUS_DEFAULT_COORDS.lng;

  useEffect(() => {
    if (!apiKey || !containerRef.current) {
      setGmapsReady(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const gmaps = await loadGoogleMapsJs(apiKey);
      if (cancelled || !gmaps?.importLibrary || !containerRef.current) return;
      try {
        const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
          gmaps.importLibrary('maps'),
          gmaps.importLibrary('marker'),
        ]);
        if (cancelled || !containerRef.current) return;

        const center = { lat: safeLat, lng: safeLng };
        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new Map(containerRef.current, {
            center,
            zoom: 16,
            mapId: 'DEMO_MAP_ID',
            disableDefaultUI: !interactive,
            zoomControl: interactive,
            internalUsageAttributionIds: ['gmp_git_agentskills_v1'],
          });

          if (interactive) {
            mapInstanceRef.current.addListener('click', (e) => {
              const clickedLat = e?.latLng?.lat?.();
              const clickedLng = e?.latLng?.lng?.();
              if (Number.isFinite(clickedLat) && Number.isFinite(clickedLng)) {
                onPickCoordinates?.(clickedLat, clickedLng);
              }
            });
          }
        } else {
          mapInstanceRef.current.setCenter(center);
        }

        if (!markerRef.current) {
          markerRef.current = new AdvancedMarkerElement({
            map: mapInstanceRef.current,
            position: center,
            title: label || 'Selected Pin',
          });
        } else {
          markerRef.current.position = center;
          markerRef.current.title = label || 'Selected Pin';
        }
        setGmapsReady(true);
      } catch {
        setGmapsReady(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [apiKey, safeLat, safeLng, label, interactive, onPickCoordinates]);

  if (apiKey) {
    return (
      <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#e5e3df]`}>
        <div ref={containerRef} className="w-full h-full" />
        {!gmapsReady && (
          <iframe
            title={label || 'Location Map'}
            src={getOpenStreetMapEmbedUrl(safeLat, safeLng)}
            className="w-full h-full border-0"
            loading="lazy"
          />
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#182229]`}>
      <iframe
        title={label || 'Campus Location Preview'}
        src={getOpenStreetMapEmbedUrl(safeLat, safeLng)}
        className="w-full h-full border-0"
        loading="lazy"
      />
      <div className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-semibold flex items-center gap-1 backdrop-blur-xs">
        <MapPin className="w-3 h-3 text-emerald-400" />
        <span>Map Fallback • {safeLat.toFixed(4)}, {safeLng.toFixed(4)}</span>
      </div>
    </div>
  );
}
