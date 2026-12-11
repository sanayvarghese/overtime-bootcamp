"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface SubmissionRow {
  id: string;
  status: string;
  weighted_base_score: number;
  submitted_at: string | null;
  remarks: string | null;
  companies: { name: string } | null;
}

export default function JudgeSubmissionsPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<SubmissionRow[]>([]);

  useEffect(() => {
    supabase
      .from("company_evaluations")
      .select(
        "id, status, weighted_base_score, submitted_at, remarks, companies(name)"
      )
      .order("updated_at", { ascending: false })
      .then(({ data }) => {
        setRows((data as unknown as SubmissionRow[]) || []);
      });
  }, [supabase]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Your Submissions
        </h1>
        <p className="text-sm text-slate-500">
          Status of all evaluations you have drafted or submitted.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5 divide-y divide-slate-100">
          {rows.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No evaluations recorded yet.
            </p>
          ) : (
            rows.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {r.companies?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {r.submitted_at
                      ? `Submitted ${new Date(r.submitted_at).toLocaleString()}`
                      : "Draft"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {r.weighted_base_score} / 90
                  </span>
                  <Badge
                    variant={r.status === "submitted" ? "success" : "warning"}
                  >
                    {r.status}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
