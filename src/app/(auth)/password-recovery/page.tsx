"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, KeyRound } from "lucide-react";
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
import {
  AuroraBackground,
  ChromeOrb,
} from "@/components/ui/iridescent";

function PasswordRecoveryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isFirstLogin = searchParams.get("firstLogin") === "1";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to update password.");
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <AuroraBackground />
      <div className="relative w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <ChromeOrb size={38} />
          <div>
            <p className="font-editorial text-lg font-bold tracking-[-0.03em] text-[#16141f]">
              OVERTIME <em className="text-[#7431c5]">26</em>
            </p>
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-[#5a566b]">
              Articon · RSET Kochi
            </p>
          </div>
        </div>

        <Card className="reveal">
          <CardHeader>
            <CardTitle>
              {isFirstLogin ? "Set your new password" : "Password recovery"}
            </CardTitle>
            <CardDescription>
              {isFirstLogin
                ? "You signed in with a temporary password. Set a personal password to continue."
                : "How to reset your OVERTIME 2026 password."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isFirstLogin ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200/70 bg-rose-50/80 p-3 text-[13px] text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword">New password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  <KeyRound className="h-4 w-4" />
                  <span>
                    {loading ? "Updating..." : "Save password & continue"}
                  </span>
                </Button>
              </form>
            ) : (
              <div className="space-y-4 text-[13px] leading-relaxed text-slate-600">
                <p>
                  <strong className="text-slate-900">Participants:</strong>{" "}
                  visit the Registration Desk with your physical passport. A
                  registration volunteer can reset your password to your
                  registered phone number.
                </p>
                <p>
                  <strong className="text-slate-900">
                    Volunteers &amp; judges:
                  </strong>{" "}
                  contact an event organiser to issue a temporary password
                  reset.
                </p>
                <div className="pt-1">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 font-medium text-violet-700 hover:text-violet-900"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back to login</span>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function PasswordRecoveryPage() {
  return (
    <Suspense>
      <PasswordRecoveryContent />
    </Suspense>
  );
}
