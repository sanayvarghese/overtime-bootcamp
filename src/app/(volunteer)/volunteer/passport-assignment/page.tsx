"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Search,
  User,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { generateIdempotencyKey } from "@/lib/utils";
import { SpotRegisterForm } from "@/components/registration/spot-register-form";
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
import { Input } from "@/components/ui/input";

interface ParticipantRow {
  id: string;
  registration_id: string;
  booking_id: string | null;
  full_name: string;
  phone: string | null;
  college: string | null;
  current_passport: string | null;
}

function PassportAssignmentContent() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const initialParticipantId = searchParams.get("participantId");

  const [query, setQuery] = useState("");
  const [allParticipants, setAllParticipants] = useState<ParticipantRow[]>([]);
  const [selected, setSelected] = useState<ParticipantRow | null>(null);
  const [scannedPassport, setScannedPassport] = useState<string | null>(null);
  const [scanStatusMsg, setScanStatusMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const pendingKeyRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showSpotForm, setShowSpotForm] = useState(false);

  async function loadAll() {
    const { data, error: rpcErr } = await supabase.rpc(
      "search_participants",
      { p_query: "" }
    );
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    const list = (data as ParticipantRow[]) || [];
    setAllParticipants(list);
    if (initialParticipantId) {
      const match = list.find((p) => p.id === initialParticipantId);
      if (match) setSelected(match);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialParticipantId]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allParticipants.filter((p) => !p.current_passport);
    return allParticipants.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.registration_id.toLowerCase().includes(q) ||
        (p.booking_id || "").toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q) ||
        (p.current_passport || "").toLowerCase().includes(q)
    );
  }, [allParticipants, query]);

  async function handleScan(passportNumber: string) {
    setError(null);
    setScanStatusMsg(null);
    setScannedPassport(null);

    const { data, error: rpcErr } = await supabase.rpc("resolve_passport", {
      p_passport_number: passportNumber,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    if (data?.status !== "available") {
      const owner = data?.participant?.full_name
        ? ` (assigned to ${data.participant.full_name})`
        : "";
      setError(
        `Passport ${passportNumber} is ${data?.status || "invalid"}${owner} and cannot be assigned.`
      );
      return;
    }

    setScannedPassport(passportNumber);
    setScanStatusMsg(`Passport ${passportNumber} is valid and unassigned.`);
  }

  async function handleConfirmAssign() {
    if (!selected || !scannedPassport || submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = pendingKeyRef.current ?? generateIdempotencyKey();
      pendingKeyRef.current = idempotencyKey;
      const { data, error: rpcErr } = await supabase.rpc("assign_passport", {
        p_participant_id: selected.id,
        p_passport_number: scannedPassport,
        p_idempotency_key: idempotencyKey,
      });

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      pendingKeyRef.current = null;

      setSuccessMsg(
        `Assigned ${data.passport_number} to ${data.full_name}. Account is ready for participant activation.`
      );
      setSelected(null);
      setScannedPassport(null);
      setScanStatusMsg(null);
      setQuery("");
      loadAll();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Assign Physical Passport
        </h1>
        <p className="text-sm text-slate-500">
          Link a pre-printed physical passport to an existing registered participant.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4" />
            <span>1. Select Participant</span>
          </CardTitle>
          <CardDescription>
            Showing unassigned participants. Type to filter across all records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!selected ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                  <Input
                    className="pl-9"
                    placeholder="Filter by name, phone, or Booking ID..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={showSpotForm ? "secondary" : "outline"}
                  onClick={() => setShowSpotForm((v) => !v)}
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Spot Register</span>
                </Button>
              </div>
              {showSpotForm && (
                <SpotRegisterForm
                  submitLabel="Register & Select"
                  onCancel={() => setShowSpotForm(false)}
                  onSuccess={(participant, message) => {
                    setShowSpotForm(false);
                    setError(null);
                    setSuccessMsg(message);
                    setAllParticipants((prev) => [participant, ...prev]);
                    setSelected(participant);
                  }}
                />
              )}
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!!c.current_passport}
                    onClick={() => {
                      setSelected(c);
                      setSuccessMsg(null);
                    }}
                    className="w-full text-left rounded-lg border border-slate-200 p-3 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900">
                        {c.full_name}
                      </span>
                      {c.current_passport ? (
                        <Badge variant="secondary">
                          Already has {c.current_passport}
                        </Badge>
                      ) : (
                        <Badge variant="warning">Unassigned</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.registration_id} · {c.booking_id || "No booking ID"} ·{" "}
                      {c.college || "No college"}
                    </p>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div>
                <p className="font-semibold text-slate-900">
                  {selected.full_name}
                </p>
                <p className="text-xs text-slate-500">
                  {selected.registration_id} ·{" "}
                  {selected.booking_id || "No booking ID"} ·{" "}
                  {selected.phone || "No phone"}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(null);
                  setScannedPassport(null);
                }}
              >
                Change
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <span>2. Scan Physical Passport QR</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <PassportScanner
              onScan={handleScan}
              submitLabel="Check Passport"
              disabled={submitting}
            />
            {scanStatusMsg && (
              <p className="text-sm font-medium text-emerald-700">
                {scanStatusMsg}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {selected && scannedPassport && (
        <Card className="border-slate-900">
          <CardHeader>
            <CardTitle>3. Confirm Assignment</CardTitle>
            <CardDescription>Assign this passport?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1">
              <p>
                <span className="text-slate-500">Participant:</span>{" "}
                <strong className="text-slate-900">{selected.full_name}</strong>
              </p>
              <p>
                <span className="text-slate-500">Registration ID:</span>{" "}
                <strong>{selected.registration_id}</strong>
              </p>
              <p>
                <span className="text-slate-500">Passport Number:</span>{" "}
                <strong className="text-emerald-700">{scannedPassport}</strong>
              </p>
            </div>

            <Button
              size="lg"
              className="w-full"
              onClick={handleConfirmAssign}
              disabled={submitting}
            >
              {submitting ? "Assigning..." : "Confirm & Assign Passport"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PassportAssignmentPage() {
  return (
    <Suspense>
      <PassportAssignmentContent />
    </Suspense>
  );
}
