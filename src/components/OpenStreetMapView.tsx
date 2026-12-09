import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LatLngPoint, RouteSourceType, SupplierType } from '../types';

export interface OsmMapMarker {
  id: string;
  label: string;
  sublabel?: string;
  location: LatLngPoint;
  kind: 'origin' | SupplierType | 'osm_shop' | 'selected_stop';
  orderNumber?: number;
}

interface OpenStreetMapViewProps {
  center: LatLngPoint;
  zoom?: number;
  markers?: OsmMapMarker[];
  routeGeometry?: LatLngPoint[];
  routeSource?: RouteSourceType;
  interactivePicker?: boolean;
  pickedLocation?: LatLngPoint | null;
  onPickLocation?: (location: LatLngPoint) => void;
  heightClass?: string;
  caption?: string;
}

const MARKER_COLORS: Record<OsmMapMarker['kind'], { bg: string; border: string; badge: string }> = {
  origin: { bg: '#143B2A', border: '#FFFFFF', badge: 'Start' },
  supermarket: { bg: '#2563EB', border: '#FFFFFF', badge: 'SM' },
  kade: { bg: '#C85200', border: '#FFFFFF', badge: 'KD' },
  farmer: { bg: '#15803D', border: '#FFFFFF', badge: 'FM' },
  home_gardener: { bg: '#0D9488', border: '#FFFFFF', badge: 'HG' },
  osm_shop: { bg: '#6D28D9', border: '#FFFFFF', badge: 'OSM' },
  selected_stop: { bg: '#C85200', border: '#FEF08A', badge: '★' },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(kind: OsmMapMarker['kind'], orderNumber?: number): L.DivIcon {
  const palette = MARKER_COLORS[kind] || MARKER_COLORS.kade;
  const text = orderNumber ? String(orderNumber) : palette.badge;
  const isOrigin = kind === 'origin';
  const size = isOrigin ? 28 : 26;

  return L.divIcon({
    className: 'sathiye-osm-pin',
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${palette.bg};
      border:2.5px solid ${palette.border};
      color:#ffffff;
      font-size:${text.length > 2 ? '8px' : '10px'};
      font-weight:800;
      display:flex;
      align-items:center;
      justify-content:center;
      box-shadow:0 2px 6px rgba(0,0,0,0.28);
      font-family:system-ui,-apple-system,sans-serif;
    ">${escapeHtml(text)}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export const OpenStreetMapView: React.FC<OpenStreetMapViewProps> = ({
  center,
  zoom = 13,
  markers = [],
  routeGeometry,
  routeSource,
  interactivePicker = false,
  pickedLocation = null,
  onPickLocation,
  heightClass = 'h-56',
  caption,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickLocation);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    onPickRef.current = onPickLocation;
  }, [onPickLocation]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    });

    tileLayer.on('tileerror', () => {
      setTileError(true);
    });
    tileLayer.on('tileload', () => {
      setTileError(false);
    });

    tileLayer.addTo(map);
    const layerGroup = L.layerGroup().addTo(map);

    if (interactivePicker) {
      map.on('click', (ev: L.LeafletMouseEvent) => {
        const rounded: LatLngPoint = {
          lat: Math.round(ev.latlng.lat * 100000) / 100000,
          lng: Math.round(ev.latlng.lng * 100000) / 100000,
        };
        onPickRef.current?.(rounded);
      });
    }

    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    // Ensure tiles size correctly inside animated modals
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactivePicker]);

  // Update markers, route polyline, and map bounds reactively
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    for (const m of markers) {
      const marker = L.marker([m.location.lat, m.location.lng], {
        icon: createPinIcon(m.kind, m.orderNumber),
      });
      const popupContent = `<div style="font-size:12px;line-height:1.35;">
        <strong>${escapeHtml(m.label)}</strong>
        ${m.sublabel ? `<div style="color:#57534E;font-size:11px;margin-top:2px;">${escapeHtml(m.sublabel)}</div>` : ''}
      </div>`;
      marker.bindPopup(popupContent);
      marker.addTo(layerGroup);
      boundsPoints.push([m.location.lat, m.location.lng]);
    }

    if (interactivePicker && pickedLocation) {
      const pickedMarker = L.marker([pickedLocation.lat, pickedLocation.lng], {
        icon: createPinIcon('selected_stop'),
      });
      pickedMarker.bindPopup(
        `<div style="font-size:12px;"><strong>Collection Location</strong><div style="color:#57534E;font-size:11px;">${pickedLocation.lat.toFixed(5)}, ${pickedLocation.lng.toFixed(5)}</div></div>`
      );
      pickedMarker.addTo(layerGroup);
      boundsPoints.push([pickedLocation.lat, pickedLocation.lng]);
    }

    if (routeGeometry && routeGeometry.length >= 2) {
      const latLngs: L.LatLngExpression[] = routeGeometry.map((pt) => [pt.lat, pt.lng]);
      const isApprox = routeSource === 'approximate_estimate' || routeSource === 'estimated_fallback';
      const polyline = L.polyline(latLngs, {
        color: isApprox ? '#D97706' : '#143B2A',
        weight: isApprox ? 3.5 : 4.5,
        opacity: 0.85,
        dashArray: isApprox ? '7, 7' : undefined,
      });
      polyline.addTo(layerGroup);
      for (const pt of routeGeometry) {
        boundsPoints.push([pt.lat, pt.lng]);
      }
    }

    if (interactivePicker) {
      const target = pickedLocation || center;
      map.setView([target.lat, target.lng], Math.max(zoom, 14), { animate: true });
    } else if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], zoom);
    } else {
      map.setView([center.lat, center.lng], zoom);
    }

    setTimeout(() => map.invalidateSize(), 80);
  }, [center.lat, center.lng, zoom, markers, routeGeometry, routeSource, interactivePicker, pickedLocation]);

  return (
    <div className="rounded-2xl overflow-hidden border border-[#E7E5E4] bg-[#F5F5F4] shadow-xs">
      <div className={`relative w-full ${heightClass}`}>
        <div ref={containerRef} className="w-full h-full z-0" />
        {interactivePicker && (
          <div className="pointer-events-none absolute top-2 left-2 right-10 z-[400]">
            <span className="inline-block bg-white/95 text-[#1C1917] text-[10px] font-bold px-2.5 py-1 rounded-lg border border-[#E7E5E4] shadow-xs">
              Tap anywhere on the map to set your collection pin
            </span>
          </div>
        )}
        {tileError && (
          <div className="absolute bottom-2 left-2 right-2 z-[400] bg-[#FFFBEB]/95 border border-[#FDE68A] text-[#92400E] text-[10px] font-semibold px-2.5 py-1.5 rounded-lg">
            OpenStreetMap map tiles could not load (offline or restricted network). Coordinates and approximate distances still work locally.
          </div>
        )}
      </div>
      {caption && (
        <div className="px-3 py-1.5 bg-white border-t border-[#F0EFEA] flex items-center justify-between gap-2 text-[10px] text-[#57534E]">
          <span>{caption}</span>
          <span className="font-semibold text-[#143B2A] shrink-0">OSM Free Map</span>
        </div>
      )}
    </div>
  );
};
