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

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.08fr_0.92fr]">
        {/* Brand panel */}
        <div className="hidden lg:block">
          <ul className="portal-meta">
            <li className="portal-date">18–20 Dec 2026</li>
            <li>RSET Kochi</li>
            <li>Articon AI Bootcamp</li>
          </ul>

          <div className="mt-7 flex items-center gap-4">
            <img
              src="/brand/rset-official.png"
              alt="RSET Kochi"
              className="h-9 w-auto object-contain brightness-0"
            />
            <span className="h-6 w-px bg-[rgba(42,30,70,0.16)]" aria-hidden />
            <img
              src="/brand/articon-official.png"
              alt="Articon"
              className="h-9 w-auto rounded-md object-contain"
            />
          </div>

          <div className="mt-5">
            <img
              src="/brand/overtime-wordmark.png"
              alt="OVERTIME 2026"
              className="h-14 w-auto object-contain"
            />
          </div>

          <h1 className="font-editorial mt-7 max-w-lg text-[2.85rem] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#16141f]">
            Articon&apos;s AI bootcamp at{" "}
            <em className="font-bold text-[#492074]">RSET Kochi</em>.
          </h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-[#5a566b]">
            Workshops, carnival stalls, and a corporate simulation — built for
            students who want to ship.
          </p>

          <dl className="mt-8 grid max-w-md grid-cols-3 border-y border-[rgba(42,30,70,0.14)] py-3">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5a566b]">
                Days
              </dt>
              <dd className="font-numeral mt-1 text-lg font-semibold tracking-[-0.04em] text-[#16141f]">
                03
              </dd>
            </div>
            <div className="border-l border-[rgba(42,30,70,0.14)] pl-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5a566b]">
                Stalls
              </dt>
              <dd className="font-numeral mt-1 text-lg font-semibold tracking-[-0.04em] text-[#16141f]">
                13
              </dd>
            </div>
            <div className="border-l border-[rgba(42,30,70,0.14)] pl-4">
              <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5a566b]">
                Companies
              </dt>
              <dd className="font-numeral mt-1 text-lg font-semibold tracking-[-0.04em] text-[#16141f]">
                05
              </dd>
            </div>
          </dl>
        </div>

        {/* Form */}
        <div className="w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="mb-6 space-y-3 lg:hidden">
            <ul className="portal-meta">
              <li className="portal-date">18–20 Dec 2026</li>
              <li>RSET Kochi</li>
            </ul>
            <div className="flex items-center gap-3">
              <ChromeOrb size={36} />
              <div>
                <p className="font-editorial text-lg font-bold tracking-[-0.03em] text-[#16141f]">
                  OVERTIME <em className="text-[#7431c5]">26</em>
                </p>
                <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-[#5a566b]">
                  Articon · RSET Kochi
                </p>
              </div>
            </div>
          </div>

          <Card className="reveal">
            <CardHeader className="pb-4">
              <div className="grid grid-cols-2 gap-1 rounded-full border border-[rgba(42,30,70,0.14)] bg-[#f7f5fc] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("participant");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-full py-2 text-[13px] font-semibold transition-all",
                    mode === "participant"
                      ? "btn-iridescent text-white"
                      : "text-[#5a566b] hover:text-[#16141f]"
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
                    "flex items-center justify-center gap-1.5 rounded-full py-2 text-[13px] font-semibold transition-all",
                    mode === "staff"
                      ? "btn-iridescent text-white"
                      : "text-[#5a566b] hover:text-[#16141f]"
                  )}
                >
                  <Shield className="h-4 w-4" />
                  <span>Staff &amp; Judges</span>
                </button>
              </div>
              <CardTitle className="pt-3 text-xl">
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
                      className="text-[11px] font-medium text-[#492074] hover:text-[#23134e]"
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
                <div className="mt-5 border-t border-[rgba(42,30,70,0.12)] pt-4 text-center text-[12px] text-[#5a566b]">
                  New volunteer?{" "}
                  <Link
                    href="/volunteer-signup"
                    className="font-medium text-[#492074] underline underline-offset-4 hover:text-[#23134e]"
                  >
                    Sign up for approval
                  </Link>
                </div>
              )}

              {canInstall && !isInstalled && (
                <div className="mt-4 flex justify-center border-t border-[rgba(42,30,70,0.12)] pt-3">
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
