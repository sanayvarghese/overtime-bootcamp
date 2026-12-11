"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Plus,
  QrCode,
  Save,
  Trash2,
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

interface WorkshopRow {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  resource_person: string | null;
  venue: string | null;
  points: number;
  sponsor_name: string | null;
  sponsor_logo_url: string | null;
  completion_qr_token: string | null;
  is_active: boolean;
}

export default function AdminWorkshopsPage() {
  const supabase = createClient();
  const [workshops, setWorkshops] = useState<WorkshopRow[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<{
    workshop: WorkshopRow;
    svg: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newWs, setNewWs] = useState({
    code: "",
    title: "",
    description: "",
    resource_person: "",
    venue: "",
    points: "15",
    sponsor_name: "",
    sponsor_logo_url: "",
    completion_qr_token: "",
  });

  async function load() {
    const { data, error: err } = await supabase
      .from("workshops")
      .select(
        "id, code, title, description, resource_person, venue, points, sponsor_name, sponsor_logo_url, completion_qr_token, is_active"
      )
      .order("code", { ascending: true });
    if (err) {
      setError(err.message);
      return;
    }
    setWorkshops((data as WorkshopRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!qrPreview) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setQrPreview(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [qrPreview]);

  function updateField(
    id: string,
    field: keyof WorkshopRow,
    val: string | number | boolean
  ) {
    setWorkshops((prev) =>
      prev.map((w) => (w.id === id ? { ...w, [field]: val } : w))
    );
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const code =
      newWs.code.trim().toUpperCase() || `WS${workshops.length + 1}`;
    const token =
      newWs.completion_qr_token.trim().toUpperCase() || `${code}-OVT26`;

    const { error: insErr } = await supabase.from("workshops").insert({
      code,
      title: newWs.title.trim(),
      description: newWs.description.trim() || null,
      resource_person: newWs.resource_person.trim() || null,
      venue: newWs.venue.trim() || null,
      points: Number(newWs.points) || 15,
      sponsor_name: newWs.sponsor_name.trim() || null,
      sponsor_logo_url: newWs.sponsor_logo_url.trim() || null,
      completion_qr_token: token,
      is_active: true,
    });

    if (insErr) {
      setError(insErr.message);
      return;
    }

    setShowAdd(false);
    setNewWs({
      code: "",
      title: "",
      description: "",
      resource_person: "",
      venue: "",
      points: "15",
      sponsor_name: "",
      sponsor_logo_url: "",
      completion_qr_token: "",
    });
    setNotice(`Added workshop ${code}.`);
    load();
  }

  async function saveWorkshop(w: WorkshopRow) {
    setError(null);
    setNotice(null);
    const { error: err } = await supabase
      .from("workshops")
      .update({
        code: w.code?.trim().toUpperCase() || null,
        title: w.title.trim(),
        description: w.description?.trim() || null,
        resource_person: w.resource_person?.trim() || null,
        venue: w.venue?.trim() || null,
        points: Number(w.points) || 15,
        sponsor_name: w.sponsor_name?.trim() || null,
        sponsor_logo_url: w.sponsor_logo_url?.trim() || null,
        completion_qr_token:
          w.completion_qr_token?.trim().toUpperCase() || null,
        is_active: w.is_active,
      })
      .eq("id", w.id);

    if (err) {
      setError(err.message);
      return;
    }
    setNotice(`Saved "${w.title}".`);
    setExpandedId(null);
  }

  async function removeWorkshop(w: WorkshopRow) {
    if (!window.confirm(`Remove workshop "${w.title}"?`)) return;
    setError(null);
    const { error: delErr } = await supabase
      .from("workshops")
      .delete()
      .eq("id", w.id);
    if (delErr) {
      // If attendance rows exist, deactivate instead of hard-deleting
      await supabase
        .from("workshops")
        .update({ is_active: false })
        .eq("id", w.id);
      setNotice(
        `"${w.title}" has existing attendance records, so it was marked inactive.`
      );
    } else {
      setNotice(`Removed "${w.title}".`);
    }
    load();
  }

  async function openQrModal(w: WorkshopRow) {
    const token = w.completion_qr_token?.trim() || `${w.code || "WS"}-OVT26`;
    const svg = await QRCode.toString(token, {
      type: "svg",
      margin: 2,
      width: 260,
      color: { dark: "#0f172a", light: "#ffffff" },
    });
    setQrPreview({ workshop: { ...w, completion_qr_token: token }, svg });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Workshops Management
          </h1>
          <p className="text-sm text-slate-500">
            Add or edit workshops, assign sponsors, set valid completion QR codes, and project them at the end of sessions.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" />
          <span>Add Workshop</span>
        </Button>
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
              <BookOpen className="h-4 w-4" />
              <span>Add Workshop</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Workshop Code</Label>
                <Input
                  placeholder="WS3"
                  value={newWs.code}
                  onChange={(e) => setNewWs({ ...newWs, code: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  placeholder="Applied Agents Workshop"
                  value={newWs.title}
                  onChange={(e) =>
                    setNewWs({ ...newWs, title: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Description</Label>
                <Input
                  value={newWs.description}
                  onChange={(e) =>
                    setNewWs({ ...newWs, description: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Resource Person</Label>
                <Input
                  value={newWs.resource_person}
                  onChange={(e) =>
                    setNewWs({ ...newWs, resource_person: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Venue</Label>
                <Input
                  value={newWs.venue}
                  onChange={(e) =>
                    setNewWs({ ...newWs, venue: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Points</Label>
                <Input
                  type="number"
                  value={newWs.points}
                  onChange={(e) =>
                    setNewWs({ ...newWs, points: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Completion QR Code (Valid Token)</Label>
                <Input
                  placeholder="WS3-OVT26"
                  value={newWs.completion_qr_token}
                  onChange={(e) =>
                    setNewWs({
                      ...newWs,
                      completion_qr_token: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Sponsor Name</Label>
                <Input
                  value={newWs.sponsor_name}
                  onChange={(e) =>
                    setNewWs({ ...newWs, sponsor_name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Sponsor Logo URL</Label>
                <Input
                  placeholder="https://..."
                  value={newWs.sponsor_logo_url}
                  onChange={(e) =>
                    setNewWs({ ...newWs, sponsor_logo_url: e.target.value })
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
                <Button type="submit">Create Workshop</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {workshops.map((w) => {
          const isEditing = expandedId === w.id;
          return (
            <Card key={w.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base flex flex-wrap items-center gap-2">
                      <span>{w.title}</span>
                      {w.code && <Badge variant="secondary">{w.code}</Badge>}
                      <Badge variant={w.is_active ? "success" : "danger"}>
                        {w.is_active ? "Active" : "Inactive"}
                      </Badge>
                      {w.sponsor_name && (
                        <Badge variant="warning">{w.sponsor_name}</Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      {w.resource_person || "TBD"} · {w.venue || "TBD"} · +
                      {w.points} pts · QR Code:{" "}
                      <code className="font-mono font-semibold text-slate-800">
                        {w.completion_qr_token || "Not set"}
                      </code>
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => openQrModal(w)}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>Show Completion QR</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setExpandedId(isEditing ? null : w.id)}
                    >
                      {isEditing ? (
                        <>
                          <ChevronUp className="h-4 w-4" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-4 w-4" />
                          <span>Edit</span>
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeWorkshop(w)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              {isEditing && (
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-100 pt-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Title</Label>
                    <Input
                      value={w.title}
                      onChange={(e) =>
                        updateField(w.id, "title", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Code</Label>
                    <Input
                      value={w.code || ""}
                      onChange={(e) =>
                        updateField(w.id, "code", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Completion QR Token</Label>
                    <Input
                      value={w.completion_qr_token || ""}
                      onChange={(e) =>
                        updateField(
                          w.id,
                          "completion_qr_token",
                          e.target.value
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Description</Label>
                    <Input
                      value={w.description || ""}
                      onChange={(e) =>
                        updateField(w.id, "description", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Points</Label>
                    <Input
                      type="number"
                      value={w.points}
                      onChange={(e) =>
                        updateField(
                          w.id,
                          "points",
                          Number(e.target.value) || 0
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Resource Person</Label>
                    <Input
                      value={w.resource_person || ""}
                      onChange={(e) =>
                        updateField(w.id, "resource_person", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Venue</Label>
                    <Input
                      value={w.venue || ""}
                      onChange={(e) =>
                        updateField(w.id, "venue", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Sponsor Name</Label>
                    <Input
                      value={w.sponsor_name || ""}
                      onChange={(e) =>
                        updateField(w.id, "sponsor_name", e.target.value)
                      }
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Sponsor Logo URL</Label>
                    <Input
                      value={w.sponsor_logo_url || ""}
                      onChange={(e) =>
                        updateField(w.id, "sponsor_logo_url", e.target.value)
                      }
                    />
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pb-2">
                      <input
                        type="checkbox"
                        checked={w.is_active}
                        onChange={(e) =>
                          updateField(w.id, "is_active", e.target.checked)
                        }
                      />
                      Active
                    </label>
                    <Button size="sm" onClick={() => saveWorkshop(w)}>
                      <Save className="h-4 w-4" />
                      <span>Save Workshop</span>
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Projector QR Modal (Portal to document.body for full-screen black backdrop) */}
      {qrPreview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setQrPreview(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          >
            <Card
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white text-center shadow-2xl"
            >
              <CardHeader className="relative pb-2">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setQrPreview(null)}
                  aria-label="Close QR modal"
                  className="absolute right-3 top-3"
                >
                  <X className="h-5 w-5" />
                </Button>
                <CardTitle className="pr-8">{qrPreview.workshop.title}</CardTitle>
                <CardDescription>
                  Participants scan this QR code on their phone to mark the workshop completed.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center space-y-4 pb-6">
                <div
                  className="rounded-2xl border border-slate-200 bg-white p-3"
                  dangerouslySetInnerHTML={{ __html: qrPreview.svg }}
                />
                <div className="space-y-1">
                  <p className="font-mono text-lg font-bold text-slate-900">
                    {qrPreview.workshop.completion_qr_token}
                  </p>
                  {qrPreview.workshop.sponsor_name && (
                    <p className="text-xs text-slate-500">
                      Sponsored by {qrPreview.workshop.sponsor_name}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setQrPreview(null)}
                >
                  Close
                </Button>
              </CardContent>
            </Card>
          </div>,
          document.body
        )}
    </div>
  );
}
