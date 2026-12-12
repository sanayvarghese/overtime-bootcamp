"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { enqueueOfflineAction } from "@/lib/offline-queue";
import { generateIdempotencyKey } from "@/lib/utils";
import { PassportScanner } from "@/components/scan/passport-scanner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface ResolvedParticipant {
  id: string;
  registration_id: string;
  booking_id: string | null;
  full_name: string;
  college: string | null;
  phone: string | null;
  current_passport: string;
}

interface ScanOutcomeResult {
  kind: "success" | "duplicate" | "error";
  message: string;
}

interface VolunteerScanFlowProps {
  actionLabel: string;
  canConfirm?: boolean;
  disabled?: boolean;
  renderOutcomeControls?: (participant: ResolvedParticipant) => React.ReactNode;
  onConfirm: (
    participant: ResolvedParticipant,
    idempotencyKey: string
  ) => Promise<{ ok: boolean; duplicate?: boolean; message: string }>;
  offlineRpc?: {
    rpcName: string;
    buildParams: (participant: ResolvedParticipant) => Record<string, unknown>;
    label: (participant: ResolvedParticipant) => string;
  };
}

export function VolunteerScanFlow({
  actionLabel,
  canConfirm = true,
  disabled = false,
  renderOutcomeControls,
  onConfirm,
  offlineRpc,
}: VolunteerScanFlowProps) {
  const supabase = createClient();
  const [participant, setParticipant] = useState<ResolvedParticipant | null>(
    null
  );
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanOutcomeResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const pendingKeyRef = useRef<string | null>(null);

  async function handleScan(passportNumber: string) {
    setLookupError(null);
    setResult(null);
    setParticipant(null);
    pendingKeyRef.current = null;

    const { data, error } = await supabase.rpc("resolve_passport", {
      p_passport_number: passportNumber,
    });

    if (error) {
      setLookupError(error.message);
      return;
    }

    if (!data || data.status !== "active" || !data.participant) {
      const statusLabel = data?.status || "invalid";
      setLookupError(
        statusLabel === "available"
          ? `Passport ${passportNumber} is not assigned to any participant yet.`
          : `Passport ${passportNumber} is ${statusLabel} and cannot be used.`
      );
      return;
    }

    setParticipant(data.participant as ResolvedParticipant);
  }

  async function handleConfirmClick() {
    if (!participant || !canConfirm || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setResult(null);
    const idempotencyKey = pendingKeyRef.current ?? generateIdempotencyKey();
    pendingKeyRef.current = idempotencyKey;

    if (offlineRpc && typeof navigator !== "undefined" && !navigator.onLine) {
      const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
      await enqueueOfflineAction({
        id: idempotencyKey,
        userId: sessionData.session?.user?.id,
        rpcName: offlineRpc.rpcName,
        params: offlineRpc.buildParams(participant),
        label: offlineRpc.label(participant),
        status: "pending",
      });
      setResult({
        kind: "duplicate",
        message: "Offline: Action queued locally and will sync automatically when online.",
      });
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    try {
      const res = await onConfirm(participant, idempotencyKey);
      if (res.ok) {
        setResult({ kind: "success", message: res.message });
      } else if (res.duplicate) {
        setResult({ kind: "duplicate", message: res.message });
      } else {
        setResult({ kind: "error", message: res.message });
      }
    } catch (err) {
      if (offlineRpc) {
        const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
        await enqueueOfflineAction({
          id: idempotencyKey,
          userId: sessionData.session?.user?.id,
          rpcName: offlineRpc.rpcName,
          params: offlineRpc.buildParams(participant),
          label: offlineRpc.label(participant),
          status: "pending_verification",
        });
        setResult({
          kind: "duplicate",
          message: "Connection lost: Action queued offline for sync.",
        });
      } else {
        setResult({
          kind: "error",
          message: err instanceof Error ? err.message : "Failed to record.",
        });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function resetScan() {
    pendingKeyRef.current = null;
    setParticipant(null);
    setLookupError(null);
    setResult(null);
  }

  return (
    <div className="space-y-4">
      {!participant && (
        <Card>
          <CardHeader>
            <CardTitle>Scan or Enter Passport</CardTitle>
          </CardHeader>
          <CardContent>
            <PassportScanner
              onScan={handleScan}
              submitLabel="Resolve"
              disabled={disabled}
            />
          </CardContent>
        </Card>
      )}

      {lookupError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{lookupError}</span>
        </div>
      )}

      {participant && !result && (
        <Card className="border-violet-300/70">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                <span>{participant.full_name}</span>
              </CardTitle>
              <Badge variant="success">{participant.current_passport}</Badge>
            </div>
            <p className="text-[11px] text-slate-500">
              {participant.registration_id}
              {participant.college ? ` · ${participant.college}` : ""}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {renderOutcomeControls && renderOutcomeControls(participant)}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetScan}
                disabled={submitting}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleConfirmClick}
                disabled={submitting || !canConfirm || disabled}
                className="flex-[2]"
              >
                {submitting ? "Saving..." : actionLabel}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card
          className={
            result.kind === "success"
              ? "border-emerald-300/70 bg-emerald-50/80"
              : result.kind === "duplicate"
                ? "border-amber-300/70 bg-amber-50/80"
                : "border-rose-300/70 bg-rose-50/80"
          }
        >
          <CardContent className="pt-5 space-y-4">
            <div className="flex items-start gap-2.5">
              {result.kind === "success" ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
              ) : result.kind === "duplicate" ? (
                <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-slate-900">
                  {result.kind === "success"
                    ? "Recorded"
                    : result.kind === "duplicate"
                      ? "Duplicate Blocked"
                      : "Error"}
                </p>
                <p className="text-[13px] text-slate-700">{result.message}</p>
              </div>
            </div>

            <Button size="lg" className="w-full" onClick={resetScan}>
              <RotateCcw className="h-4 w-4" />
              <span>Scan Next Participant</span>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
