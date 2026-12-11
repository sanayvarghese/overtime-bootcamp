"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface AuditRow {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  after_state: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const supabase = createClient();
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    supabase
      .rpc("get_audit_logs_with_actors", { p_limit: 150 })
      .then(({ data }) => {
        setLogs((data as AuditRow[]) || []);
      });
  }, [supabase]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Audit Logs
        </h1>
        <p className="text-sm text-slate-500">
          Immutable log of every QR scan, passport assignment/replacement, attendance, and score entry with the acting volunteer or organiser.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Volunteer / Actor</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Details</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3">
                    <p className="text-xs font-medium text-slate-900">
                      {l.actor_name || "System"}
                    </p>
                    <Badge variant="secondary" className="mt-0.5">
                      {l.actor_role || "system"}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs text-slate-900">
                    {l.action}
                  </td>
                  <td className="py-2 pr-3 text-xs text-slate-600 max-w-[260px] truncate">
                    {l.after_state
                      ? JSON.stringify(l.after_state)
                      : `${l.entity_type} ${l.entity_id || ""}`}
                  </td>
                  <td className="py-2 text-xs text-slate-500">
                    {l.reason || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
