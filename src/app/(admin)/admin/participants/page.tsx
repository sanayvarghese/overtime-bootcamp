"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { normalizePhone } from "@/lib/utils";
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

interface Participant {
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

export default function AdminParticipantsPage() {
  const supabase = createClient();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "assigned" | "unassigned">("all");
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState("");
  const [regId, setRegId] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [phone, setPhone] = useState("");
  const [college, setCollege] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadParticipants() {
    const { data, error: err } = await supabase
      .from("participants")
      .select(
        "id, registration_id, booking_id, full_name, email, phone, college, current_passport, activated_at"
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (err) {
      setError(err.message);
      return;
    }
    setParticipants((data as Participant[]) || []);
  }

  useEffect(() => {
    loadParticipants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddParticipant(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: insErr } = await supabase.from("participants").insert({
      registration_id: regId.trim(),
      booking_id: bookingId.trim() || null,
      full_name: fullName.trim(),
      phone: phone.trim() || null,
      phone_norm: phone ? normalizePhone(phone) : null,
      college: college.trim() || null,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setFullName("");
    setRegId("");
    setBookingId("");
    setPhone("");
    setCollege("");
    setShowAdd(false);
    loadParticipants();
  }

  const filtered = participants.filter((p) => {
    if (filter === "assigned" && !p.current_passport) return false;
    if (filter === "unassigned" && p.current_passport) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.registration_id.toLowerCase().includes(q) ||
      (p.booking_id || "").toLowerCase().includes(q) ||
      (p.current_passport || "").toLowerCase().includes(q) ||
      (p.phone || "").includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Participants
          </h1>
          <p className="text-sm text-slate-500">
            Permanent participant records ({participants.length} total).
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/passports">
            <Button variant="outline" size="sm">
              Passport Inventory
            </Button>
          </Link>
          <Link href="/admin/passport-history">
            <Button variant="outline" size="sm">
              Passport History
            </Button>
          </Link>
          <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" />
            <span>Add Participant</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showAdd && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              <span>Add Participant</span>
            </CardTitle>
            <CardDescription>
              Creates a permanent participant UUID (unassigned passport).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAddParticipant}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Registration ID</Label>
                <Input
                  placeholder="REG-0006"
                  value={regId}
                  onChange={(e) => setRegId(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Booking ID</Label>
                <Input
                  placeholder="BK-1006"
                  value={bookingId}
                  onChange={(e) => setBookingId(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  placeholder="9876543215"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>College</Label>
                <Input
                  placeholder="RSET Kochi"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAdd(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Participant</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Filter by name, registration ID, passport..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1">
              {(["all", "assigned", "unassigned"] as const).map((f) => (
                <Button
                  key={f}
                  size="sm"
                  variant={filter === f ? "default" : "outline"}
                  onClick={() => setFilter(f)}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Reg / Booking</th>
                  <th className="py-2 pr-3">College</th>
                  <th className="py-2 pr-3">Passport</th>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {p.full_name}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">
                      {p.registration_id}
                      {p.booking_id ? ` / ${p.booking_id}` : ""}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {p.college || "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {p.current_passport ? (
                        <Badge variant="success">{p.current_passport}</Badge>
                      ) : (
                        <Badge variant="warning">Unassigned</Badge>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {p.activated_at ? (
                        <Badge variant="secondary">Active</Badge>
                      ) : (
                        <span className="text-xs text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={
                          p.current_passport
                            ? `/volunteer/passport-replacement?participantId=${p.id}`
                            : `/volunteer/passport-assignment?participantId=${p.id}`
                        }
                        className="text-xs font-medium text-slate-900 hover:underline"
                      >
                        {p.current_passport ? "Replace" : "Assign"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
