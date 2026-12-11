"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CreditCard,
  Download,
  KeyRound,
  Shield,
} from "lucide-react";
import { usePwaInstall } from "@/components/pwa/pwa-install-context";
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
import { cn } from "@/lib/utils";

type LoginMode = "participant" | "staff";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>("participant");
  const [passportNumber, setPassportNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { canInstall, isInstalled, triggerInstall } = usePwaInstall();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload =
        mode === "participant"
          ? { mode: "participant", passportNumber, password }
          : { mode: "staff", email, password };

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Sign in failed.");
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
    <div className="relative min-h-screen overflow-hidden">
      <AuroraBackground />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Brand panel */}
        <div className="hidden lg:block">
          <div className="flex items-center gap-3">
            <ChromeOrb size={46} />
            <div>
              <p className="font-display text-lg font-semibold tracking-tight text-slate-900">
                OVERTIME <span className="text-iridescent">2026</span>
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-slate-500">
                Articon · RSET Kochi
              </p>
            </div>
          </div>

          <h1 className="mt-10 max-w-lg font-display text-[2.6rem] font-semibold leading-[1.08] tracking-tight text-slate-900">
            Articon&apos;s AI bootcamp at{" "}
            <span className="text-iridescent">RSET Kochi</span>.
          </h1>
          <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-slate-500">
            Workshops, carnival stalls, and a corporate simulation — built for
            students who want to ship.
          </p>
        </div>

        {/* Form */}
        <div className="w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <ChromeOrb size={40} />
            <div>
              <p className="font-display text-base font-semibold tracking-tight text-slate-900">
                OVERTIME <span className="text-iridescent">2026</span>
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-slate-500">
                Articon · RSET Kochi
              </p>
            </div>
          </div>

          <Card className="reveal">
            <CardHeader className="pb-4">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/70 bg-violet-50/70 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("participant");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-medium transition-all",
                    mode === "participant"
                      ? "btn-iridescent text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Participant</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("staff");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-medium transition-all",
                    mode === "staff"
                      ? "btn-iridescent text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Shield className="h-4 w-4" />
                  <span>Staff &amp; Judges</span>
                </button>
              </div>
              <CardTitle className="pt-3 text-lg">
                {mode === "participant" ? "Participant login" : "Staff login"}
              </CardTitle>
              <CardDescription>
                {mode === "participant"
                  ? "Use your passport number and password."
                  : "For volunteers, organisers and judges."}
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200/70 bg-rose-50/80 p-3 text-[13px] text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {mode === "participant" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="passportNumber">Passport number</Label>
                    <Input
                      id="passportNumber"
                      placeholder="OVT26-00001"
                      value={passportNumber}
                      onChange={(e) => setPassportNumber(e.target.value)}
                      autoComplete="username"
                      required
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="staff@overtime26.dev"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/password-recovery"
                      className="text-[11px] font-medium text-violet-700 hover:text-violet-900"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  <KeyRound className="h-4 w-4" />
                  <span>{loading ? "Signing in..." : "Sign in"}</span>
                  {!loading && <ArrowRight className="h-3.5 w-3.5" />}
                </Button>
              </form>

              {mode === "staff" && (
                <div className="mt-5 border-t border-violet-900/5 pt-4 text-center text-[12px] text-slate-600">
                  New volunteer?{" "}
                  <Link
                    href="/volunteer-signup"
                    className="font-medium text-violet-700 underline underline-offset-4 hover:text-violet-900"
                  >
                    Sign up for approval
                  </Link>
                </div>
              )}

              {canInstall && !isInstalled && (
                <div className="mt-4 pt-3 border-t border-violet-900/5 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={triggerInstall}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Install Mobile App</span>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
