"use client";

import { useRef, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { generateIdempotencyKey } from "@/lib/utils";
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

export interface SpotRegisteredParticipant {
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

interface SpotRegisterFormProps {
  onSuccess: (participant: SpotRegisteredParticipant, message: string) => void;
  onCancel?: () => void;
  submitLabel?: string;
}

export function SpotRegisterForm({
  onSuccess,
  onCancel,
  submitLabel = "Register Participant",
}: SpotRegisterFormProps) {
  const supabase = createClient();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [college, setCollege] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const pendingKeyRef = useRef<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);

    const key = pendingKeyRef.current ?? generateIdempotencyKey();
    pendingKeyRef.current = key;

    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "spot_register_participant",
        {
          p_full_name: fullName.trim(),
          p_phone: phone.trim(),
          p_email: email.trim() || null,
          p_college: college.trim() || null,
          p_booking_id: bookingId.trim() || null,
          p_idempotency_key: key,
        }
      );

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      if (!data?.ok || !data?.participant) {
        setError(data?.message || "Failed to register participant.");
        return;
      }

      pendingKeyRef.current = null;
      setFullName("");
      setPhone("");
      setEmail("");
      setCollege("");
      setBookingId("");
      onSuccess(data.participant as SpotRegisteredParticipant, data.message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Card className="border-slate-300">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4" />
              <span>Spot Registration</span>
            </CardTitle>
            <CardDescription>
              Register a walk-in participant who is not in the imported list.
            </CardDescription>
          </div>
          {onCancel && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onCancel}
              aria-label="Close spot registration"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="spot-name">Full Name *</Label>
              <Input
                id="spot-name"
                required
                minLength={2}
                placeholder="e.g. Ananya Nair"
                value={fullName}
                onChange={(e) => {
                  pendingKeyRef.current = null;
                  setFullName(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="spot-phone">Phone Number *</Label>
              <Input
                id="spot-phone"
                type="tel"
                required
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => {
                  pendingKeyRef.current = null;
                  setPhone(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="spot-email">Email (optional)</Label>
              <Input
                id="spot-email"
                type="email"
                placeholder="name@college.edu"
                value={email}
                onChange={(e) => {
                  pendingKeyRef.current = null;
                  setEmail(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="spot-college">College (optional)</Label>
              <Input
                id="spot-college"
                placeholder="e.g. RSET Kochi"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="spot-booking">Booking ID (optional)</Label>
              <Input
                id="spot-booking"
                placeholder="Optional reference / ticket ID"
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={submitting}>
              {submitting ? "Registering..." : submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
