"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SponsorRow {
  id: string;
  name: string;
  tier_label: string | null;
  target_url: string | null;
  display_priority: number;
}

export default function AdminSettingsPage() {
  const supabase = createClient();
  const [reqWorkshops, setReqWorkshops] = useState("2");
  const [sqCap, setSqCap] = useState("10");
  const [problemUrl, setProblemUrl] = useState("");
  const [mapSyncMode, setMapSyncMode] = useState<"realtime" | "polling">(
    "realtime"
  );
  const [sponsors, setSponsors] = useState<SponsorRow[]>([]);
  const [spName, setSpName] = useState("");
  const [spTier, setSpTier] = useState("Title");
  const [spUrl, setSpUrl] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const [sRes, spRes] = await Promise.all([
      supabase.from("event_settings").select("key, value"),
      supabase
        .from("sponsor_assets")
        .select("id, name, tier_label, target_url, display_priority")
        .order("display_priority"),
    ]);

    for (const row of sRes.data || []) {
      if (row.key === "cert_required_workshops")
        setReqWorkshops(String(row.value));
      if (row.key === "side_quest_company_cap") setSqCap(String(row.value));
      if (row.key === "problem_statement_url")
        setProblemUrl(typeof row.value === "string" ? row.value : "");
      if (row.key === "map_sync_mode")
        setMapSyncMode(row.value === "polling" ? "polling" : "realtime");
    }
    setSponsors((spRes.data as SponsorRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveSettings() {
    setNotice(null);
    await supabase.from("event_settings").upsert([
      {
        key: "cert_required_workshops",
        value: Number(reqWorkshops) || 2,
      },
      {
        key: "side_quest_company_cap",
        value: Number(sqCap) || 10,
      },
      {
        key: "problem_statement_url",
        value: problemUrl.trim(),
      },
      {
        key: "map_sync_mode",
        value: mapSyncMode,
      },
    ]);
    setNotice("Saved event settings.");
  }

  async function addSponsor(e: React.FormEvent) {
    e.preventDefault();
    await supabase.from("sponsor_assets").insert({
      name: spName.trim(),
      tier_label: spTier.trim() || null,
      target_url: spUrl.trim() || null,
      display_priority: sponsors.length + 1,
    });
    setSpName("");
    setSpUrl("");
    load();
  }

  async function removeSponsor(id: string) {
    await supabase.from("sponsor_assets").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Event Settings &amp; Sponsors
        </h1>
        <p className="text-sm text-slate-500">
          Configure global rules and sponsor branding shown on participant dashboards.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Core Rules</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Required Workshops for Certificate</Label>
            <Input
              type="number"
              value={reqWorkshops}
              onChange={(e) => setReqWorkshops(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Side-Quest Company Cap (pts)</Label>
            <Input
              type="number"
              value={sqCap}
              onChange={(e) => setSqCap(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Problem Statement File Link</Label>
            <Input
              value={problemUrl}
              onChange={(e) => setProblemUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-1 sm:col-span-3">
            <Label>Campus Map Status Sync Mode</Label>
            <select
              value={mapSyncMode}
              onChange={(e) =>
                setMapSyncMode(
                  e.target.value === "polling" ? "polling" : "realtime"
                )
              }
              className="h-10 w-full sm:w-80 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="realtime">
                Realtime (Instant — uses WebSocket connections)
              </option>
              <option value="polling">
                Polling (Every 20s — Free Tier connection-safe)
              </option>
            </select>
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button onClick={saveSettings}>
              <Save className="h-4 w-4" />
              <span>Save Settings</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sponsor Branding</CardTitle>
          <CardDescription>
            Displayed on the Participant Dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addSponsor} className="grid gap-2 sm:grid-cols-4">
            <Input
              placeholder="Sponsor name"
              value={spName}
              onChange={(e) => setSpName(e.target.value)}
              required
            />
            <Input
              placeholder="Tier (Title / Venue)"
              value={spTier}
              onChange={(e) => setSpTier(e.target.value)}
            />
            <Input
              placeholder="Website URL (https://...)"
              value={spUrl}
              onChange={(e) => setSpUrl(e.target.value)}
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              <span>Add Sponsor</span>
            </Button>
          </form>

          <div className="divide-y divide-slate-100">
            {sponsors.map((sp) => (
              <div
                key={sp.id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span>
                  <strong>{sp.name}</strong>{" "}
                  <span className="text-xs text-slate-500">
                    ({sp.tier_label || "Partner"})
                  </span>
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => removeSponsor(sp.id)}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
