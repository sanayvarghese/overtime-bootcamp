"use client";

import { useEffect, useRef, useState } from "react";
import type LType from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, WifiOff } from "lucide-react";
import {
  CAMPUS_CENTER,
  type CampusVenue,
  type VenueCategory,
} from "@/lib/campus-venues";

interface CampusOsmMapProps {
  venues: CampusVenue[];
  selectedVenueId: string;
  onSelectVenue: (venueId: string) => void;
  className?: string;
}

const categoryDotColor: Record<VenueCategory, string> = {
  carnival: "#ffffff",
  hall: "#4f46e5",
  canteen: "#d97706",
  ground: "#059669",
  registration: "#db2777",
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function createVenueIcon(
  L: typeof LType,
  venue: CampusVenue,
  isSelected: boolean
) {
  const isHub = Boolean(venue.isCarnivalHub);
  const dot = categoryDotColor[venue.category];

  const bg = isHub
    ? "background: linear-gradient(113deg, #492074, #271444 60%, #3a2374); color: #ffffff; border-color: #ffffff;"
    : isSelected
      ? "background: #16141f; color: #ffffff; border-color: #ffffff;"
      : "background: rgba(255, 255, 255, 0.96); color: #16141f; border-color: rgba(42, 30, 70, 0.22);";

  const ring = isSelected
    ? "box-shadow: 0 0 0 3px rgba(116, 49, 197, 0.45), 0 8px 20px -6px rgba(22, 20, 31, 0.45);"
    : "box-shadow: 0 4px 12px -4px rgba(22, 20, 31, 0.28);";

  const html = `
    <div style="
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 9999px;
      border: 1.5px solid;
      font-family: var(--font-sans, ui-sans-serif, system-ui, sans-serif);
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1.2;
      white-space: nowrap;
      transform: translate(-50%, -50%);
      cursor: pointer;
      transition: transform 0.15s ease;
      ${bg}
      ${ring}
    ">
      <span style="
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        flex-shrink: 0;
        background: ${isSelected && !isHub ? "#a78bfa" : dot};
      "></span>
      <span>${escapeHtml(venue.shortLabel)}</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: "campus-osm-pin",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function CampusOsmMap({
  venues,
  selectedVenueId,
  onSelectVenue,
  className,
}: CampusOsmMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const markersLayerRef = useRef<LType.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectVenue);
  const venuesRef = useRef(venues);
  const selectedIdRef = useRef(selectedVenueId);
  const prevSelectedIdRef = useRef(selectedVenueId);
  const [tileOffline, setTileOffline] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectVenue;
  }, [onSelectVenue]);

  useEffect(() => {
    venuesRef.current = venues;
    selectedIdRef.current = selectedVenueId;
  }, [venues, selectedVenueId]);

  useEffect(() => {
    let disposed = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [CAMPUS_CENTER.lat, CAMPUS_CENTER.lng],
        zoom: CAMPUS_CENTER.zoom,
        minZoom: 16,
        maxZoom: 19,
        maxBounds: [
          [9.989, 76.353],
          [9.997, 76.365],
        ],
        maxBoundsViscosity: 0.7,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      const tileLayer = L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        }
      );

      tileLayer.on("tileerror", () => {
        setTileOffline(true);
      });
      tileLayer.on("tileload", () => {
        setTileOffline(false);
      });
      tileLayer.addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      markersLayerRef.current = layerGroup;

      renderMarkers(
        L,
        layerGroup,
        venuesRef.current,
        selectedIdRef.current
      );
    }

    initMap();

    return () => {
      disposed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersLayerRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  function renderMarkers(
    L: typeof LType,
    layerGroup: LType.LayerGroup,
    visibleVenues: CampusVenue[],
    activeId: string
  ) {
    layerGroup.clearLayers();
    for (const venue of visibleVenues) {
      const isSelected = venue.id === activeId;
      const marker = L.marker([venue.lat, venue.lng], {
        icon: createVenueIcon(L, venue, isSelected),
        zIndexOffset: isSelected ? 600 : venue.isCarnivalHub ? 300 : 100,
      });

      marker.on("click", () => {
        onSelectRef.current(venue.id);
      });

      marker.addTo(layerGroup);
    }
  }

  useEffect(() => {
    const L = leafletRef.current;
    const layerGroup = markersLayerRef.current;
    if (!L || !layerGroup) return;

    renderMarkers(L, layerGroup, venues, selectedVenueId);
  }, [venues, selectedVenueId]);

  useEffect(() => {
    if (prevSelectedIdRef.current === selectedVenueId) return;
    prevSelectedIdRef.current = selectedVenueId;

    const map = mapRef.current;
    if (!map) return;
    const selected = venuesRef.current.find((v) => v.id === selectedVenueId);
    if (selected) {
      map.panTo([selected.lat, selected.lng], { animate: true });
    }
  }, [selectedVenueId]);

  function handleRecenter() {
    mapRef.current?.setView(
      [CAMPUS_CENTER.lat, CAMPUS_CENTER.lng],
      CAMPUS_CENTER.zoom,
      { animate: true }
    );
  }

  return (
    <div className={className}>
      <div className="relative isolate h-full w-full overflow-hidden rounded-xl border border-[rgba(42,30,70,0.14)] bg-slate-100">
        <div
          ref={containerRef}
          className="h-full w-full z-0"
          aria-label="Rajagiri School of Engineering and Technology campus OpenStreetMap"
        />

        {tileOffline && (
          <div className="pointer-events-none absolute left-3 bottom-7 z-[400] inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-[11px] font-medium text-amber-800 shadow-sm backdrop-blur">
            <WifiOff className="h-3 w-3 shrink-0" />
            <span>Map tiles unavailable offline; venue markers remain active.</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          title="Center on RSET campus"
          className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-[rgba(42,30,70,0.16)] bg-white/95 px-3 py-1.5 text-[11.5px] font-medium text-slate-800 shadow-sm backdrop-blur transition-colors hover:bg-white"
        >
          <LocateFixed className="h-3.5 w-3.5 text-[#7431c5]" />
          <span>Center Campus</span>
        </button>
      </div>
    </div>
  );
}
