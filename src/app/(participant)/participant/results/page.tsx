"use client";

import { useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, Clock, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { DashboardData } from "@/app/(participant)/participant/dashboard/page";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ResultsQueryData {
  dash: DashboardData | null;
  byCategory: Record<string, number>;
}

export default function ParticipantResultsPage() {
  const supabase = createClient();

  const { data } = useQuery<ResultsQueryData>({
    queryKey: ["participant-results"],
    queryFn: async () => {
      const [dRes, txRes] = await Promise.all([
        supabase.rpc("get_my_dashboard"),
        supabase
          .from("score_transactions")
          .select("category, points")
          .eq("status", "active"),
      ]);
      if (dRes.error) throw new Error(dRes.error.message);

      const grouped: Record<string, number> = {};
      for (const row of (txRes.data as { category: string; points: number }[]) ||
        []) {
        grouped[row.category] = (grouped[row.category] || 0) + row.points;
      }

      return {
        dash: (dRes.data as DashboardData) ?? null,
        byCategory: grouped,
      };
    },
  });

  const dash = data?.dash ?? null;
  const byCategory = data?.byCategory ?? {};

  if (!dash) {
    return <div className="h-40 rounded-xl bg-slate-200 animate-pulse" />;
  }

  const certStatus = dash.certificate.status;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Personal Results &amp; Certificate
        </h1>
        <p className="text-sm text-slate-500">
          Your individual standing and certificate eligibility status.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Trophy className="h-4 w-4" />
              <span>Individual Standing</span>
            </CardDescription>
            <CardTitle className="text-2xl">
              Rank #{dash.standing.rank} of {dash.standing.total_participants}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">
            Total Individual Score:{" "}
            <strong className="text-slate-900">
              {dash.standing.total_points} pts
            </strong>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Award className="h-4 w-4" />
              <span>Certificate Eligibility</span>
            </CardDescription>
            <CardTitle className="text-2xl">
              {certStatus === "eligible"
                ? "Eligible"
                : certStatus === "pending_verification"
                  ? "Pending Verification"
                  : "Not Yet Eligible"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {certStatus === "eligible" ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                {dash.certificate.verified_count}/
                {dash.certificate.required_workshops} workshops verified
              </Badge>
            ) : (
              <Badge variant="warning">
                <Clock className="h-3.5 w-3.5 mr-1" />
                {dash.certificate.verified_count}/
                {dash.certificate.required_workshops} workshops verified
              </Badge>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Points by Category</CardTitle>
          <CardDescription>
            Company scores are tracked separately and never added to individual points.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {Object.keys(byCategory).length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No points earned yet.
            </p>
          ) : (
            Object.entries(byCategory).map(([cat, pts]) => (
              <div
                key={cat}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <span className="capitalize font-medium text-slate-900">
                  {cat.replace("_", " ")}
                </span>
                <Badge variant="success">+{pts} pts</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
