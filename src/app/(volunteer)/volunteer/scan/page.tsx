"use client";

import { useState } from "react";
import { AlertCircle, UserCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PassportScanner } from "@/components/scan/passport-scanner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ResolvedParticipant } from "@/components/scan/volunteer-scan-flow";

export default function VolunteerScanPage() {
  const supabase = createClient();
  const [participant, setParticipant] = useState<ResolvedParticipant | null>(
    null
  );
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleScan(passportNumber: string) {
    setError(null);
    setParticipant(null);
    setStatusLabel(null);

    const { data, error: rpcErr } = await supabase.rpc("resolve_passport", {
      p_passport_number: passportNumber,
    });
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setStatusLabel(data?.status || "invalid");
    if (data?.participant) {
      setParticipant(data.participant as ResolvedParticipant);
    } else {
      setError(data?.message || `Passport ${passportNumber} is ${data?.status}.`);
    }
  }

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Passport Verification Lookup
        </h1>
        <p className="text-sm text-slate-500">
          Scan a passport QR to verify participant identity and passport status. Scanning alone does not award points.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <PassportScanner onScan={handleScan} submitLabel="Verify" />
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {participant && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                <span>{participant.full_name}</span>
              </CardTitle>
              <Badge
                variant={statusLabel === "active" ? "success" : "danger"}
              >
                {statusLabel}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="text-sm space-y-1 text-slate-600">
            <p>
              <span className="text-slate-500">Active Passport:</span>{" "}
              <strong className="text-slate-900">
                {participant.current_passport}
              </strong>
            </p>
            <p>
              <span className="text-slate-500">Registration ID:</span>{" "}
              {participant.registration_id}
            </p>
            <p>
              <span className="text-slate-500">College:</span>{" "}
              {participant.college || "—"}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
