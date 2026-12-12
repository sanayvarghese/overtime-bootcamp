"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { DashboardData } from "@/app/(participant)/participant/dashboard/page";
import { PassportScanner } from "@/components/scan/passport-scanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ParticipantWorkshopsPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [scanningWorkshopId, setScanningWorkshopId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const scanningLockRef = useRef(false);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["participant-dashboard"],
    queryFn: async () => {
      const { data: rpcData, error } = await supabase.rpc("get_my_dashboard");
      if (error) throw new Error(error.message);
      return rpcData as DashboardData;
    },
  });

  async function handleScanWorkshopQr(workshopId: string, token: string) {
    if (scanningLockRef.current) return;
    scanningLockRef.current = true;
    setFeedback(null);
    try {
      const { data: res, error } = await supabase.rpc("complete_workshop_by_qr", {
        p_workshop_id: workshopId,
        p_qr_token: token,
      });

      if (error) {
        setFeedback({ kind: "error", message: error.message });
        return;
      }

      if (!res?.ok) {
        setFeedback({
          kind: "error",
          message: res?.message || "Invalid workshop QR code.",
        });
        return;
      }

      setFeedback({
        kind: "success",
        message: res.message || "Workshop marked completed!",
      });
      setScanningWorkshopId(null);
      queryClient.invalidateQueries({ queryKey: ["participant-dashboard"] });
    } finally {
      scanningLockRef.current = false;
    }
  }

  if (isLoading || !data) {
    return <div className="h-40 rounded-xl bg-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Workshops &amp; Certificate Eligibility
        </h1>
        <p className="text-sm text-slate-500">
          Scan the official workshop QR code after completing each session. Verified attendance at {data.certificate.required_workshops} workshops is required for your certificate.
        </p>
      </div>

      {feedback && (
        <div
          className={
            feedback.kind === "success"
              ? "flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
              : "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          }
        >
          {feedback.kind === "success" ? (
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Certificate Progress</CardTitle>
          <CardDescription>
            {data.certificate.verified_count} of{" "}
            {data.certificate.required_workshops} workshops completed
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{
                width: `${Math.min(
                  100,
                  (data.certificate.verified_count /
                    Math.max(1, data.certificate.required_workshops)) *
                    100
                )}%`,
              }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {data.workshops.map((w) => {
          const isScanning = scanningWorkshopId === w.id;
          return (
            <Card key={w.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-slate-500" />
                    <span>{w.title}</span>
                  </CardTitle>
                  {w.attendance_status === "verified" ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Completed (+{w.points} pts)
                    </Badge>
                  ) : w.attendance_status === "pending" ? (
                    <Badge variant="warning">Pending Verification</Badge>
                  ) : (
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3 mr-1" />
                      Not Completed
                    </Badge>
                  )}
                </div>
                {w.description && (
                  <CardDescription>{w.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Resource person: {w.resource_person || "TBD"}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>Venue: {w.venue || "TBD"}</span>
                  </p>
                </div>

                {w.attendance_status === "not_attended" && !isScanning && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setFeedback(null);
                      setScanningWorkshopId(w.id);
                    }}
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Scan Workshop QR</span>
                  </Button>
                )}

                {isScanning && (
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">
                        Scan Workshop QR
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setScanningWorkshopId(null)}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Close</span>
                      </Button>
                    </div>
                    <PassportScanner
                      onScan={(token) => handleScanWorkshopQr(w.id, token)}
                      placeholder="WS1-OVT26"
                      submitLabel="Verify QR"
                    />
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
