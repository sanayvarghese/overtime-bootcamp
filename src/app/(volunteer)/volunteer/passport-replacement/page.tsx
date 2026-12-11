"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { generateIdempotencyKey } from "@/lib/utils";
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
import { Label } from "@/components/ui/label";

interface ParticipantRow {
  id: string;
  registration_id: string;
  booking_id: string | null;
  full_name: string;
  phone: string | null;
  college: string | null;
  current_passport: string | null;
}

function PassportReplacementContent() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const initialParticipantId = searchParams.get("participantId");

  const [query, setQuery] = useState("");
  const [allParticipants, setAllParticipants] = useState<ParticipantRow[]>([]);
  const [selected, setSelected] = useState<ParticipantRow | null>(null);
  const [newPassport, setNewPassport] = useState<string | null>(null);
  const [reason, setReason] = useState("Lost passport");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    if (!q) return allParticipants.filter((p) => !!p.current_passport);
    return allParticipants.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.registration_id.toLowerCase().includes(q) ||
        (p.booking_id || "").toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q) ||
        (p.current_passport || "").toLowerCase().includes(q)
    );
  }, [allParticipants, query]);

  async function handleScanNew(passportNumber: string) {
    setError(null);
    setNewPassport(null);

    const { data, error: rpcErr } = await supabase.rpc("resolve_passport", {
      p_passport_number: passportNumber,
    });
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    if (data?.status !== "available") {
      setError(
        `Passport ${passportNumber} is ${data?.status || "invalid"} and cannot be used as a replacement.`
      );
      return;
    }
    setNewPassport(passportNumber);
  }

  async function handleConfirmReplace() {
    if (!selected || !newPassport) return;
    setError(null);
    setSubmitting(true);
    try {
      const idempotencyKey = generateIdempotencyKey();
      const { data, error: rpcErr } = await supabase.rpc("replace_passport", {
        p_participant_id: selected.id,
        p_new_passport_number: newPassport,
        p_reason: reason,
        p_idempotency_key: idempotencyKey,
      });

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      setSuccessMsg(
        `Replaced ${data.previous_passport} with ${data.new_passport} for ${data.full_name}. All attendance, scores, and team assignments remain intact.`
      );
      setSelected(null);
      setNewPassport(null);
      setQuery("");
      loadAll();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Replace Lost or Damaged Passport
        </h1>
        <p className="text-sm text-slate-500">
          Revokes the old passport and activates a new one while preserving the participant&apos;s permanent UUID, scores, and attendance.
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
            <span>1. Find Participant</span>
          </CardTitle>
          <CardDescription>
            Showing participants with active passports. Type to filter.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!selected ? (
            <>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  className="pl-9"
                  placeholder="Filter by name, phone, booking ID, or old passport..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!c.current_passport}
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
                        <Badge variant="default">{c.current_passport}</Badge>
                      ) : (
                        <Badge variant="warning">No active passport</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.registration_id} · {c.college || "No college"}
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
                  Current Passport:{" "}
                  <strong className="text-slate-900">
                    {selected.current_passport}
                  </strong>
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(null);
                  setNewPassport(null);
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
              <RefreshCw className="h-4 w-4" />
              <span>2. Scan New Physical Passport &amp; Reason</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <PassportScanner
              onScan={handleScanNew}
              submitLabel="Verify New"
              disabled={submitting}
            />
            <div className="space-y-1.5">
              <Label htmlFor="reason">Replacement Reason</Label>
              <Input
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Lost passport / Damaged passport"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {selected && newPassport && (
        <Card className="border-slate-900">
          <CardHeader>
            <CardTitle>3. Confirm Replacement</CardTitle>
            <CardDescription>Replace existing passport?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1">
              <p>
                <span className="text-slate-500">Participant:</span>{" "}
                <strong>{selected.full_name}</strong>
              </p>
              <p>
                <span className="text-slate-500">Permanent ID:</span>{" "}
                <code className="text-xs">{selected.id}</code>
              </p>
              <p>
                <span className="text-slate-500">Previous Passport:</span>{" "}
                <strong className="text-red-600 line-through">
                  {selected.current_passport}
                </strong>
              </p>
              <p>
                <span className="text-slate-500">New Passport:</span>{" "}
                <strong className="text-emerald-700">{newPassport}</strong>
              </p>
              <p>
                <span className="text-slate-500">Reason:</span> {reason}
              </p>
            </div>

            <Button
              size="lg"
              className="w-full"
              onClick={handleConfirmReplace}
              disabled={submitting}
            >
              {submitting ? "Replacing..." : "Confirm & Replace Passport"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PassportReplacementPage() {
  return (
    <Suspense>
      <PassportReplacementContent />
    </Suspense>
  );
}
