"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { MapPin, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CAMPUS_VENUES } from "@/lib/campus-venues";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const CampusOsmMap = dynamic(
  () => import("@/components/map/campus-osm-map"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[360px] w-full animate-pulse rounded-xl bg-slate-100" />
    ),
  }
);

interface MapPinItem {
  id: string;
  label: string;
  location_type: string;
  x_percent: number;
  y_percent: number;
}

export default function AdminMapEditorPage() {
  const supabase = createClient();
  const [pins, setPins] = useState<MapPinItem[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<string>("");
  const [selectedVenueId, setSelectedVenueId] = useState<string>("new-canteen");
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase
      .from("map_locations")
      .select("id, label, location_type, x_percent, y_percent")
      .order("label");
    const list = (data as MapPinItem[]) || [];
    setPins(list);
    if (!selectedPinId && list.length > 0) setSelectedPinId(list[0].id);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!selectedPinId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;

    setPins((prev) =>
      prev.map((p) =>
        p.id === selectedPinId
          ? {
              ...p,
              x_percent: Math.min(96, Math.max(4, x)),
              y_percent: Math.min(96, Math.max(4, y)),
            }
          : p
      )
    );
  }

  async function saveAll() {
    setNotice(null);
    for (const p of pins) {
      await supabase
        .from("map_locations")
        .update({ x_percent: p.x_percent, y_percent: p.y_percent })
        .eq("id", p.id);
    }
    setNotice("Saved all campus map coordinates.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Campus Map Pin Editor
          </h1>
          <p className="text-sm text-slate-500">
            Select a location below, then tap anywhere on the map to reposition it.
          </p>
        </div>
        <Button onClick={saveAll} size="sm">
          <Save className="h-4 w-4" />
          <span>Save All Positions</span>
        </Button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">RSET OpenStreetMap Campus Reference</CardTitle>
          <CardDescription>
            Participant map uses live OpenStreetMap tiles around Rajagiri School of Engineering &amp; Technology. All AI Career Carnival stalls are unified under New Canteen / SAC.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CampusOsmMap
            venues={CAMPUS_VENUES}
            selectedVenueId={selectedVenueId}
            onSelectVenue={setSelectedVenueId}
            className="h-[360px] w-full"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Legacy Map Pin Positions</CardTitle>
          <CardDescription>
            Currently editing:{" "}
            <strong>
              {pins.find((p) => p.id === selectedPinId)?.label || "None"}
            </strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <select
            value={selectedPinId}
            onChange={(e) => setSelectedPinId(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm mb-4"
          >
            {pins.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.x_percent}%, {p.y_percent}%)
              </option>
            ))}
          </select>

          <div
            onClick={handleCanvasClick}
            className="relative w-full h-[420px] rounded-xl border border-slate-300 bg-slate-100 cursor-crosshair overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px]"
          >
            {pins.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  setSelectedPinId(p.id);
                }}
                style={{ left: `${p.x_percent}%`, top: `${p.y_percent}%` }}
                className={cn(
                  "-translate-x-1/2 -translate-y-1/2 absolute flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium shadow-xs",
                  p.id === selectedPinId
                    ? "bg-grad-primary text-white border-white ring-2 ring-violet-400 z-10"
                    : "bg-white text-slate-700 border-slate-300"
                )}
              >
                <MapPin className="h-3 w-3" />
                <span className="max-w-[90px] truncate">{p.label}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
