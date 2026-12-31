'use client';

import * as React from 'react';
import L from 'leaflet';
import type { Salon } from '@/types/database';
import { DEFAULT_SALON_IMAGE } from '@/lib/utils';

export default function NearbyMap({
  center,
  salons,
  onSelectBook,
  focusedSalonId = null,
}: {
  center: { lat: number; lng: number };
  salons: Salon[];
  onSelectBook: (salon: Salon) => void;
  focusedSalonId?: string | null;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerRef = React.useRef<L.LayerGroup | null>(null);
  const markersByIdRef = React.useRef<Map<string, L.Marker>>(new Map());
  const onSelectBookRef = React.useRef(onSelectBook);

  React.useEffect(() => {
    onSelectBookRef.current = onSelectBook;
  }, [onSelectBook]);

  // Mount Leaflet map once
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([center.lat, center.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersByIdRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update markers & bounds in-place whenever center or filtered salons change
  React.useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();

    const userIcon = L.divIcon({
      className: '',
      html: '<div class="user-location-dot"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([center.lat, center.lng], { icon: userIcon })
      .addTo(group)
      .bindPopup(
        '<div style="padding:10px 12px;font-weight:700;font-size:12px;background:#0A0A0A;color:#FACC15;">Your Current Location</div>'
      );

    const bounds: L.LatLngExpression[] = [[center.lat, center.lng]];

    salons.forEach((salon) => {
      if (salon.latitude == null || salon.longitude == null) return;
      const lat = Number(salon.latitude);
      const lng = Number(salon.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      bounds.push([lat, lng]);

      const salonIcon = L.divIcon({
        className: '',
        html: `<div style="width:32px;height:32px;border-radius:10px;background:#0A0A0A;border:2px solid #FACC15;color:#FACC15;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:2px 2px 0 #0A0A0A;">✂</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const popupEl = document.createElement('div');
      popupEl.innerHTML = `
        <div style="background:var(--g-surface);color:var(--g-text);">
          <img src="${salon.image_url || DEFAULT_SALON_IMAGE}" alt="${salon.name}" style="width:100%;height:105px;object-fit:cover;display:block;border-bottom:1.5px solid var(--g-border);" />
          <div style="padding:10px 12px;">
            <div style="font-weight:800;font-size:13px;line-height:1.2;">${salon.name}</div>
            <div style="font-size:11px;color:var(--g-text-muted);margin-top:3px;">${salon.address}, ${salon.city}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;font-size:11px;font-weight:700;">
              <span style="background:var(--g-badge-bg);color:var(--g-badge-text);border:1px solid var(--g-border);border-radius:999px;padding:1px 7px;">★ ${Number(salon.rating ?? 4.5).toFixed(1)}</span>
              ${typeof salon.dist_km === 'number' ? `<span style="color:var(--g-text);">${salon.dist_km.toFixed(1)} km away</span>` : ''}
            </div>
            <button type="button" data-book="${salon.id}" style="margin-top:8px;width:100%;background:#FACC15;color:#0A0A0A;border:1.5px solid var(--g-btn-primary-border);box-shadow:2px 2px 0 var(--g-shadow-primary-btn);border-radius:8px;padding:6px 10px;font-size:12px;font-weight:800;cursor:pointer;">Book Now</button>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: salonIcon }).addTo(group);
      marker.bindPopup(popupEl);
      marker.on('popupopen', () => {
        const btn = popupEl.querySelector(`[data-book="${salon.id}"]`);
        btn?.addEventListener('click', () => onSelectBookRef.current(salon));
      });
      markersByIdRef.current.set(salon.id, marker);
    });

    if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds).pad(0.18), { maxZoom: 15 });
    } else {
      map.flyTo([center.lat, center.lng], 13, { duration: 0.5 });
    }
  }, [center.lat, center.lng, salons]);

  // Fly camera & open popup smoothly when a card is clicked
  React.useEffect(() => {
    if (!focusedSalonId || !mapRef.current) return;
    const marker = markersByIdRef.current.get(focusedSalonId);
    if (!marker) return;
    mapRef.current.flyTo(marker.getLatLng(), 15, { duration: 0.6 });
    marker.openPopup();
  }, [focusedSalonId]);

  return (
    <div
      ref={containerRef}
      className="h-[440px] w-full rounded-2xl border-2 border-[var(--g-border)] shadow-[4px_4px_0px_var(--g-shadow)] sm:h-[540px]"
    />
  );
}
