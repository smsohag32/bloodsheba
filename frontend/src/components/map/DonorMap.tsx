import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { DEFAULT_BD_CENTER } from '@/lib/constants';
import type { PublicDonorCard } from '@/store/api';

interface DonorMapProps {
  donors: readonly PublicDonorCard[];
  center?: { lat: number; lng: number } | null;
  radiusKm?: number;
}

/**
 * Privacy-preserving Leaflet map. Renders coarse ~1.1km donor zone circles
 * rather than exact home pins, plus an optional search radius overlay.
 */
export function DonorMap({ donors, center, radiusKm }: DonorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initial = center ?? DEFAULT_BD_CENTER;
    const map = L.map(containerRef.current, {
      center: [initial.lat, initial.lng],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (center) {
      map.setView([center.lat, center.lng], radiusKm && radiusKm >= 25 ? 10 : 12);
      if (radiusKm) {
        L.circle([center.lat, center.lng], {
          radius: radiusKm * 1000,
          color: '#9f1239',
          weight: 1.5,
          fillColor: '#9f1239',
          fillOpacity: 0.06,
        }).addTo(layer);
      }
    }

    for (const donor of donors) {
      if (!donor.approximateLocation) continue;
      const { lat, lng } = donor.approximateLocation;
      const marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: donor.isExactMatch ? '#9f1239' : '#d97706',
        fillOpacity: 0.9,
      });

      const distanceText = donor.distanceKm !== null ? ` · ~${donor.distanceKm} km` : '';
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4">
          <strong>${donor.bloodGroup}</strong> (${donor.isExactMatch ? 'Exact' : 'Compatible'})<br/>
          ${donor.fullName}<br/>
          <span style="color:#52525b">${donor.maskedPhone}${distanceText}</span>
        </div>`,
      );
      marker.addTo(layer);
    }
  }, [donors, center, radiusKm]);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div ref={containerRef} className="h-[460px] w-full z-0" />
      <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
        Map pins show approximate ~1 km zones to protect donor home privacy.
      </div>
    </div>
  );
}
