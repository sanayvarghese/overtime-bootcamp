"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SpotRegisterForm } from "@/components/registration/spot-register-form";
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
  email: string | null;
  phone: string | null;
  college: string | null;
  current_passport: string | null;
  activated_at: string | null;
}

export default function VolunteerRegistrationPage() {
  const supabase = createClient();
  const [allParticipants, setAllParticipants] = useState<ParticipantRow[]>([]);
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"unassigned" | "all" | "assigned">(
    "unassigned"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSpotRegister, setShowSpotRegister] = useState(false);

  async function loadParticipants() {
    setError(null);
    setLoading(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "search_participants",
        { p_query: "" }
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setAllParticipants((data as ParticipantRow[]) || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadParticipants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allParticipants.filter((p) => {
      if (!q) {
        if (filterMode === "unassigned" && p.current_passport) return false;
        if (filterMode === "assigned" && !p.current_passport) return false;
        return true;
      }
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.registration_id.toLowerCase().includes(q) ||
        (p.booking_id || "").toLowerCase().includes(q) ||
        (p.email || "").toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q) ||
        (p.current_passport || "").toLowerCase().includes(q)
      );
    });
  }, [allParticipants, query, filterMode]);

  async function handleResetPasswordToPhone(participant: ParticipantRow) {
    const confirmed = window.confirm(
      `Reset password for ${participant.full_name} (${participant.current_passport || participant.registration_id}) back to their registered phone number?`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    const res = await fetch("/api/auth/reset-participant-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: participant.id }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data.error || "Failed to reset password.");
      return;
    }
    setNotice(data.message);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Registration &amp; Passport Desk
          </h1>
          <p className="text-sm text-slate-500">
            Showing unassigned participants. Type to filter across all {allParticipants.length} participants instantly.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={showSpotRegister ? "secondary" : "outline"}
            onClick={() => setShowSpotRegister((v) => !v)}
          >
            <UserPlus className="h-4 w-4" />
            <span>Spot Register</span>
          </Button>
          <Link href="/volunteer/passport-assignment">
            <Button size="sm">
              <CreditCard className="h-4 w-4" />
              <span>Assign Passport</span>
            </Button>
          </Link>
          <Link href="/volunteer/passport-replacement">
            <Button size="sm" variant="outline">
              <RefreshCw className="h-4 w-4" />
              <span>Replace Passport</span>
            </Button>
          </Link>
        </div>
      </div>

      {showSpotRegister && (
        <SpotRegisterForm
          onCancel={() => setShowSpotRegister(false)}
          onSuccess={(participant, message) => {
            setShowSpotRegister(false);
            setError(null);
            setNotice(message);
            setFilterMode("unassigned");
            setQuery(participant.full_name);
            loadParticipants();
          }}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {query.trim()
              ? `Matching Participants (${filtered.length})`
              : `Awaiting Passport Assignment (${filtered.length})`}
          </CardTitle>
          <CardDescription>
            Filter by name, phone number, email, Booking ID, or Passport Number.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Type name, phone, BK-1001, or OVT26-00001..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1">
              {(
                [
                  ["unassigned", "Unassigned"],
                  ["assigned", "Assigned"],
                  ["all", "All"],
                ] as const
              ).map(([mode, label]) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={filterMode === mode ? "default" : "outline"}
                  onClick={() => setFilterMode(mode)}
                >
                  {label}
                </Button>
              ))}
            </div>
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

          {!loading && filtered.length === 0 && (
            <p className="text-sm text-slate-500 py-4 text-center">
              {query.trim()
                ? "No matching participants found."
                : "All participants currently have active passports assigned."}
            </p>
          )}

          <div className="space-y-3">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {p.full_name}
                    </span>
                    {p.current_passport ? (
                      <Badge variant="success">{p.current_passport}</Badge>
                    ) : (
                      <Badge variant="warning">Awaiting Passport</Badge>
                    )}
                    {p.activated_at && (
                      <Badge variant="secondary">
                        <UserCheck className="h-3 w-3 mr-1" />
                        Logged In
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Reg: {p.registration_id}
                    {p.booking_id ? ` · Booking: ${p.booking_id}` : ""}
                    {p.college ? ` · ${p.college}` : ""}
                    {p.phone ? ` · ${p.phone}` : ""}
                    {p.email ? ` · ${p.email}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!p.current_passport ? (
                    <Link
                      href={`/volunteer/passport-assignment?participantId=${p.id}`}
                    >
                      <Button size="sm">Assign Passport</Button>
                    </Link>
                  ) : (
                    <Link
                      href={`/volunteer/passport-replacement?participantId=${p.id}`}
                    >
                      <Button size="sm" variant="outline">
                        Replace Passport
                      </Button>
                    </Link>
                  )}

                  {(p.activated_at || p.current_passport) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResetPasswordToPhone(p)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Password</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
