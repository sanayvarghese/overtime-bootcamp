"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Save, ShieldCheck } from "lucide-react";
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
import { cn } from "@/lib/utils";
import type { AppRole, VolunteerPermission } from "@/lib/types";

const ALL_PERMS: VolunteerPermission[] = [
  "registration",
  "stall",
  "workshop",
  "corporate",
  "activity",
  "organising",
];

interface StaffRow {
  user_id: string;
  full_name: string;
  email: string;
  assigned_station: string | null;
  role: AppRole;
  is_active: boolean;
  revoked_at: string | null;
  permissions: VolunteerPermission[];
}

export default function AdminVolunteersPage() {
  const supabase = createClient();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStaff() {
    const [vRes, rRes, pRes] = await Promise.all([
      supabase
        .from("volunteers")
        .select("user_id, full_name, email, assigned_station, is_active")
        .order("created_at", { ascending: false }),
      supabase
        .from("user_roles")
        .select("user_id, role, is_active, revoked_at")
        .in("role", ["volunteer", "organiser", "judge"]),
      supabase.from("volunteer_permissions").select("user_id, permission"),
    ]);

    const roleMap = new Map(
      (rRes.data || []).map((r) => [r.user_id, r])
    );
    const permMap = new Map<string, VolunteerPermission[]>();
    for (const p of pRes.data || []) {
      const list = permMap.get(p.user_id) || [];
      list.push(p.permission as VolunteerPermission);
      permMap.set(p.user_id, list);
    }

    const rows: StaffRow[] = (vRes.data || []).map((v) => {
      const r = roleMap.get(v.user_id);
      return {
        user_id: v.user_id,
        full_name: v.full_name,
        email: v.email,
        assigned_station: v.assigned_station,
        role: (r?.role as AppRole) || "volunteer",
        is_active: r?.is_active ?? v.is_active,
        revoked_at: r?.revoked_at ?? null,
        permissions: permMap.get(v.user_id) || [],
      };
    });

    setStaff(rows);
  }

  useEffect(() => {
    loadStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateLocal(userId: string, patch: Partial<StaffRow>) {
    setStaff((prev) =>
      prev.map((s) => (s.user_id === userId ? { ...s, ...patch } : s))
    );
  }

  function togglePermission(userId: string, perm: VolunteerPermission) {
    setStaff((prev) =>
      prev.map((s) => {
        if (s.user_id !== userId) return s;
        const exists = s.permissions.includes(perm);
        return {
          ...s,
          permissions: exists
            ? s.permissions.filter((p) => p !== perm)
            : [...s.permissions, perm],
        };
      })
    );
  }

  async function saveStaff(row: StaffRow, approveOverride?: boolean) {
    setError(null);
    setNotice(null);
    setSavingId(row.user_id);
    try {
      const nextActive = approveOverride !== undefined ? approveOverride : row.is_active;
      const { error: rpcErr } = await supabase.rpc(
        "update_volunteer_permissions",
        {
          p_user_id: row.user_id,
          p_role: row.role,
          p_permissions: row.permissions,
          p_station: row.assigned_station,
          p_is_active: nextActive,
        }
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setNotice(
        approveOverride
          ? `Approved ${row.full_name} and assigned role.`
          : `Updated permissions for ${row.full_name}.`
      );
      await loadStaff();
    } finally {
      setSavingId(null);
    }
  }

  const pendingRows = staff.filter((s) => !s.is_active && !s.revoked_at);
  const existingRows = staff.filter((s) => s.is_active || !!s.revoked_at);

  function renderStaffCard(s: StaffRow, isPending: boolean) {
    return (
      <Card
        key={s.user_id}
        className={isPending ? "border-amber-300 bg-amber-50/40" : undefined}
      >
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                {isPending ? (
                  <Clock className="h-4 w-4 text-amber-600" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-slate-500" />
                )}
                <span>{s.full_name}</span>
              </CardTitle>
              <CardDescription>{s.email}</CardDescription>
            </div>
            <Badge
              variant={
                isPending ? "warning" : s.is_active ? "success" : "danger"
              }
            >
              {isPending ? "Pending Approval" : s.is_active ? "Active" : "Revoked"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">
                System Role
              </label>
              <select
                value={s.role}
                onChange={(e) =>
                  updateLocal(s.user_id, {
                    role: e.target.value as AppRole,
                  })
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="volunteer">Volunteer</option>
                <option value="organiser">Organiser</option>
                <option value="judge">Judge</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">
                Assigned Station
              </label>
              <Input
                value={s.assigned_station || ""}
                onChange={(e) =>
                  updateLocal(s.user_id, {
                    assigned_station: e.target.value,
                  })
                }
                placeholder="e.g. Stall #3, Registration"
              />
            </div>

            {!isPending && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">
                  Access Status
                </label>
                <select
                  value={s.is_active ? "active" : "revoked"}
                  onChange={(e) =>
                    updateLocal(s.user_id, {
                      is_active: e.target.value === "active",
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="revoked">Revoked</option>
                </select>
              </div>
            )}
          </div>

          {s.role === "volunteer" && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">
                Volunteer Station Permissions
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_PERMS.map((perm) => {
                  const active = s.permissions.includes(perm);
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() => togglePermission(s.user_id, perm)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-[11px] font-medium capitalize transition-all",
                        active
                          ? "btn-iridescent border-transparent text-white"
                          : "border-violet-200/60 bg-white/60 text-slate-600 hover:bg-violet-50"
                      )}
                    >
                      {perm}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            {isPending ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => saveStaff(s, false)}
                  disabled={savingId === s.user_id}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveStaff(s, true)}
                  disabled={savingId === s.user_id}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {savingId === s.user_id
                      ? "Approving..."
                      : "Approve & Assign Role"}
                  </span>
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => saveStaff(s)}
                disabled={savingId === s.user_id}
              >
                <Save className="h-4 w-4" />
                <span>
                  {savingId === s.user_id ? "Saving..." : "Save Changes"}
                </span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Volunteers &amp; Role Permissions
        </h1>
        <p className="text-sm text-slate-500">
          Approve pending volunteer signups, assign stations, toggle granular permissions, or change staff roles.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {pendingRows.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-800">
            Pending Volunteer Requests ({pendingRows.length})
          </h2>
          {pendingRows.map((s) => renderStaffCard(s, true))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Staff Directory ({existingRows.length})
        </h2>
        {existingRows.map((s) => renderStaffCard(s, false))}
      </div>
    </div>
  );
}
