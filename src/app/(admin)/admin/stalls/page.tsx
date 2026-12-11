"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Plus,
  Radio,
  Save,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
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

interface StallRow {
  id: string;
  stall_number: number;
  role_title: string;
  description: string | null;
  challenge_overview: string | null;
  prerequisites: string | null;
  required_equipment: string | null;
  session_timing: string | null;
  batch_duration_minutes: number;
  sponsor_name: string | null;
  sponsor_logo_url: string | null;
  is_active: boolean;
}

interface VolunteerRow {
  user_id: string;
  full_name: string;
  email: string;
}

interface StallAssignmentRow {
  id: string;
  stall_id: string;
  volunteer_user_id: string;
}

export default function AdminStallsPage() {
  const supabase = createClient();
  const [stalls, setStalls] = useState<StallRow[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerRow[]>([]);
  const [assignments, setAssignments] = useState<StallAssignmentRow[]>([]);
  const [selectedVolByStall, setSelectedVolByStall] = useState<
    Record<string, string>
  >({});
  const [expandedStallId, setExpandedStallId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newStall, setNewStall] = useState({
    stall_number: "",
    role_title: "",
    description: "",
    challenge_overview: "",
    prerequisites: "",
    required_equipment: "",
    session_timing: "Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM",
    batch_duration_minutes: "25",
    sponsor_name: "",
    sponsor_logo_url: "",
  });

  async function load() {
    const [sRes, vRes, aRes] = await Promise.all([
      supabase
        .from("stalls")
        .select(
          "id, stall_number, role_title, description, challenge_overview, prerequisites, required_equipment, session_timing, batch_duration_minutes, sponsor_name, sponsor_logo_url, is_active"
        )
        .order("stall_number"),
      supabase
        .from("volunteers")
        .select("user_id, full_name, email")
        .eq("is_active", true)
        .order("full_name"),
      supabase
        .from("stall_assignments")
        .select("id, stall_id, volunteer_user_id"),
    ]);

    if (sRes.error) setError(sRes.error.message);
    setStalls((sRes.data as StallRow[]) || []);
    setVolunteers((vRes.data as VolunteerRow[]) || []);
    setAssignments((aRes.data as StallAssignmentRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(
    id: string,
    field: keyof StallRow,
    val: string | number | boolean
  ) {
    setStalls((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  }

  async function handleAddStall(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const num =
      Number(newStall.stall_number) ||
      (stalls.length > 0
        ? Math.max(...stalls.map((s) => s.stall_number)) + 1
        : 1);

    const { data: inserted, error: insErr } = await supabase
      .from("stalls")
      .insert({
        stall_number: num,
        role_title: newStall.role_title.trim(),
        description: newStall.description.trim() || null,
        challenge_overview: newStall.challenge_overview.trim() || null,
        prerequisites: newStall.prerequisites.trim() || null,
        required_equipment: newStall.required_equipment.trim() || null,
        session_timing: newStall.session_timing.trim() || null,
        batch_duration_minutes: Number(newStall.batch_duration_minutes) || 25,
        sponsor_name: newStall.sponsor_name.trim() || null,
        sponsor_logo_url: newStall.sponsor_logo_url.trim() || null,
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      setError(insErr?.message || "Failed to add stall.");
      return;
    }

    await supabase.from("stall_live_status").insert({
      stall_id: inserted.id,
      status: "closed",
    });

    await supabase.from("map_locations").insert({
      label: `Stall #${num}: ${newStall.role_title.trim()}`,
      location_type: "stall",
      stall_id: inserted.id,
      x_percent: 50,
      y_percent: 50,
    });

    setShowAdd(false);
    setNewStall({
      stall_number: "",
      role_title: "",
      description: "",
      challenge_overview: "",
      prerequisites: "",
      required_equipment: "",
      session_timing: "Sat 9:00 AM - 1:00 PM & Sun 9:30 - 11:00 AM",
      batch_duration_minutes: "25",
      sponsor_name: "",
      sponsor_logo_url: "",
    });
    setNotice(`Added Stall #${num} and placed pin on Campus Map.`);
    load();
  }

  async function saveStall(s: StallRow) {
    setError(null);
    setNotice(null);
    const { error: err } = await supabase
      .from("stalls")
      .update({
        role_title: s.role_title.trim(),
        description: s.description?.trim() || null,
        challenge_overview: s.challenge_overview?.trim() || null,
        prerequisites: s.prerequisites?.trim() || null,
        required_equipment: s.required_equipment?.trim() || null,
        session_timing: s.session_timing?.trim() || null,
        batch_duration_minutes: Number(s.batch_duration_minutes) || 25,
        sponsor_name: s.sponsor_name?.trim() || null,
        sponsor_logo_url: s.sponsor_logo_url?.trim() || null,
        is_active: s.is_active,
      })
      .eq("id", s.id);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice(`Saved Stall #${s.stall_number}.`);
    setExpandedStallId(null);
  }

  async function assignVolunteer(stallId: string) {
    const volUserId = selectedVolByStall[stallId];
    if (!volUserId) return;
    setError(null);
    const { error: err } = await supabase
      .from("stall_assignments")
      .upsert(
        { stall_id: stallId, volunteer_user_id: volUserId },
        { onConflict: "stall_id,volunteer_user_id" }
      );
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Assigned volunteer to stall.");
    load();
  }

  async function removeVolunteer(assignmentId: string) {
    await supabase.from("stall_assignments").delete().eq("id", assignmentId);
    load();
  }

  const volMap = new Map(volunteers.map((v) => [v.user_id, v]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            AI Career Carnival Stalls
          </h1>
          <p className="text-sm text-slate-500">
            Manage stalls, assign volunteers, and edit campus map locations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/map-editor">
            <Button variant="outline" size="sm">
              <MapPin className="h-4 w-4" />
              <span>Campus Map Editor</span>
            </Button>
          </Link>
          <Link href="/admin/stall-status">
            <Button variant="outline" size="sm">
              <Radio className="h-4 w-4" />
              <span>Live Stall Status</span>
            </Button>
          </Link>
          <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" />
            <span>Add Stall</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {showAdd && (
        <Card className="border-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="h-4 w-4" />
              <span>Add New Carnival Stall</span>
            </CardTitle>
            <CardDescription>
              Automatically creates live status and a pin on the Campus Map Editor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAddStall}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1">
                <Label>Stall Number</Label>
                <Input
                  type="number"
                  placeholder="14"
                  value={newStall.stall_number}
                  onChange={(e) =>
                    setNewStall({ ...newStall, stall_number: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Role Title</Label>
                <Input
                  placeholder="e.g. Voice AI Engineer"
                  value={newStall.role_title}
                  onChange={(e) =>
                    setNewStall({ ...newStall, role_title: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Description</Label>
                <Input
                  value={newStall.description}
                  onChange={(e) =>
                    setNewStall({ ...newStall, description: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Challenge Overview</Label>
                <Input
                  value={newStall.challenge_overview}
                  onChange={(e) =>
                    setNewStall({
                      ...newStall,
                      challenge_overview: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Prerequisites</Label>
                <Input
                  placeholder="Mobile / Laptop"
                  value={newStall.prerequisites}
                  onChange={(e) =>
                    setNewStall({ ...newStall, prerequisites: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Required Equipment</Label>
                <Input
                  value={newStall.required_equipment}
                  onChange={(e) =>
                    setNewStall({
                      ...newStall,
                      required_equipment: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Session Timing</Label>
                <Input
                  value={newStall.session_timing}
                  onChange={(e) =>
                    setNewStall({ ...newStall, session_timing: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Batch Duration (mins)</Label>
                <Input
                  type="number"
                  value={newStall.batch_duration_minutes}
                  onChange={(e) =>
                    setNewStall({
                      ...newStall,
                      batch_duration_minutes: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Sponsor Name</Label>
                <Input
                  value={newStall.sponsor_name}
                  onChange={(e) =>
                    setNewStall({ ...newStall, sponsor_name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Sponsor Logo URL</Label>
                <Input
                  placeholder="https://..."
                  value={newStall.sponsor_logo_url}
                  onChange={(e) =>
                    setNewStall({
                      ...newStall,
                      sponsor_logo_url: e.target.value,
                    })
                  }
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAdd(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Create Stall</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {stalls.map((s) => {
          const isEditing = expandedStallId === s.id;
          const stallAssigns = assignments.filter((a) => a.stall_id === s.id);

          return (
            <Card key={s.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <span>
                        Stall #{s.stall_number}: {s.role_title}
                      </span>
                      <Badge variant={s.is_active ? "success" : "secondary"}>
                        {s.is_active ? "Active" : "Hidden"}
                      </Badge>
                      {s.sponsor_name && (
                        <Badge variant="warning">{s.sponsor_name}</Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      {s.description || "No description"} ·{" "}
                      {s.session_timing || "See schedule"} ·{" "}
                      {s.batch_duration_minutes} mins
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setExpandedStallId(isEditing ? null : s.id)
                    }
                  >
                    {isEditing ? (
                      <>
                        <ChevronUp className="h-4 w-4" />
                        <span>Close</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" />
                        <span>Edit Details</span>
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Volunteer Assignment */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-600 mr-1">
                      Assigned Volunteers:
                    </span>
                    {stallAssigns.length === 0 ? (
                      <span className="text-xs text-slate-400">None</span>
                    ) : (
                      stallAssigns.map((a) => {
                        const v = volMap.get(a.volunteer_user_id);
                        return (
                          <Badge
                            key={a.id}
                            variant="secondary"
                            className="gap-1"
                          >
                            <span>{v?.full_name || "Volunteer"}</span>
                            <button
                              type="button"
                              onClick={() => removeVolunteer(a.id)}
                              className="hover:text-red-600"
                              aria-label="Remove volunteer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        );
                      })
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <select
                      value={selectedVolByStall[s.id] || ""}
                      onChange={(e) =>
                        setSelectedVolByStall((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="">Select volunteer...</option>
                      {volunteers.map((v) => (
                        <option key={v.user_id} value={v.user_id}>
                          {v.full_name}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => assignVolunteer(s.id)}
                      disabled={!selectedVolByStall[s.id]}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Assign</span>
                    </Button>
                  </div>
                </div>

                {/* Expandable Stall Edit Form */}
                {isEditing && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-100 pt-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Role Title</Label>
                      <Input
                        value={s.role_title}
                        onChange={(e) =>
                          updateField(s.id, "role_title", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Sponsor Name</Label>
                      <Input
                        value={s.sponsor_name || ""}
                        onChange={(e) =>
                          updateField(s.id, "sponsor_name", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Sponsor Logo URL</Label>
                      <Input
                        value={s.sponsor_logo_url || ""}
                        onChange={(e) =>
                          updateField(s.id, "sponsor_logo_url", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Description</Label>
                      <Input
                        value={s.description || ""}
                        onChange={(e) =>
                          updateField(s.id, "description", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Prerequisites</Label>
                      <Input
                        value={s.prerequisites || ""}
                        onChange={(e) =>
                          updateField(s.id, "prerequisites", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Challenge Overview</Label>
                      <Input
                        value={s.challenge_overview || ""}
                        onChange={(e) =>
                          updateField(
                            s.id,
                            "challenge_overview",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Session Timing</Label>
                      <Input
                        value={s.session_timing || ""}
                        onChange={(e) =>
                          updateField(s.id, "session_timing", e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Batch Duration (mins)</Label>
                      <Input
                        type="number"
                        value={s.batch_duration_minutes}
                        onChange={(e) =>
                          updateField(
                            s.id,
                            "batch_duration_minutes",
                            Number(e.target.value) || 25
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Required Equipment</Label>
                      <Input
                        value={s.required_equipment || ""}
                        onChange={(e) =>
                          updateField(
                            s.id,
                            "required_equipment",
                            e.target.value
                          )
                        }
                      />
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pb-2">
                        <input
                          type="checkbox"
                          checked={s.is_active}
                          onChange={(e) =>
                            updateField(s.id, "is_active", e.target.checked)
                          }
                        />
                        Active
                      </label>
                      <Button size="sm" onClick={() => saveStall(s)}>
                        <Save className="h-4 w-4" />
                        <span>Save Stall</span>
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
