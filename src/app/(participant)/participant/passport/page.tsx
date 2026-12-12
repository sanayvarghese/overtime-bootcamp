"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { HologramSealSticker } from "@/components/passport/hologram-seal-sticker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ScoreTx {
  id: string;
  category: string;
  points: number;
  performance_tier: string | null;
  awarded_at: string;
}

interface Stall {
  id: string;
  stall_number: number;
  role_title: string;
}

interface CarnivalComp {
  id: string;
  stall_id: string;
  points_awarded: number;
  recorded_at: string;
  performance_tiers: { code: string; label: string } | null;
}

interface ParticipantInfo {
  full_name: string;
  registration_id: string;
  current_passport: string | null;
  college: string | null;
}

interface PassportQueryData {
  participant: ParticipantInfo | null;
  totalPoints: number;
  txs: ScoreTx[];
  stalls: Stall[];
  completions: CarnivalComp[];
}

export default function ParticipantPassportPage() {
  const supabase = createClient();
  const [passportQrSvg, setPassportQrSvg] = useState<string>("");
  const [page, setPage] = useState<0 | 1 | 2>(0);

  const { data } = useQuery<PassportQueryData>({
    queryKey: ["participant-passport"],
    queryFn: async () => {
      const [dashRes, txRes, stallRes, compRes] = await Promise.all([
        supabase.rpc("get_my_dashboard"),
        supabase
          .from("score_transactions")
          .select("id, category, points, performance_tier, awarded_at")
          .eq("status", "active")
          .order("awarded_at", { ascending: false }),
        supabase
          .from("stalls")
          .select("id, stall_number, role_title")
          .eq("is_active", true)
          .order("stall_number", { ascending: true }),
        supabase
          .from("carnival_completions")
          .select(
            "id, stall_id, points_awarded, recorded_at, performance_tiers(code, label)"
          )
          .eq("status", "active")
          .order("recorded_at", { ascending: true }),
      ]);

      if (dashRes.error) throw new Error(dashRes.error.message);

      return {
        participant: (dashRes.data?.participant as ParticipantInfo) ?? null,
        totalPoints: dashRes.data?.standing?.total_points ?? 0,
        txs: (txRes.data as ScoreTx[]) || [],
        stalls: (stallRes.data as Stall[]) || [],
        completions: (compRes.data as unknown as CarnivalComp[]) || [],
      };
    },
  });

  const participant = data?.participant ?? null;
  const totalPoints = data?.totalPoints ?? 0;
  const txs = data?.txs ?? [];
  const stalls = data?.stalls ?? [];
  const completions = data?.completions ?? [];

  useEffect(() => {
    const code = participant?.current_passport;
    if (!code) {
      setPassportQrSvg("");
      return;
    }
    QRCode.toString(code, {
      type: "svg",
      margin: 1,
      width: 88,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((svg) => setPassportQrSvg(svg))
      .catch(() => {});
  }, [participant?.current_passport]);

  // Group all stickers by stall (supports multiple stickers per stall)
  const stickersByStall = new Map<string, CarnivalComp[]>();
  for (const c of completions) {
    const arr = stickersByStall.get(c.stall_id) || [];
    arr.push(c);
    stickersByStall.set(c.stall_id, arr);
  }

  const totalStickers = completions.length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Digital Event Passport
          </h1>
          <p className="text-sm text-slate-500">
            Official OVERTIME 2026 passport booklet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            <Sparkles className="h-3 w-3 mr-1" />
            {totalStickers} {totalStickers === 1 ? "Sticker" : "Stickers"}
          </Badge>
          <Badge variant="default" className="font-mono text-xs px-3 py-1">
            <CreditCard className="h-3.5 w-3.5 mr-1.5" />
            {participant?.current_passport || "Unassigned"}
          </Badge>
        </div>
      </div>

      {/* Booklet Page Selector */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={page === 0}
          onClick={() => setPage((p) => (p > 0 ? ((p - 1) as 0 | 1 | 2) : p))}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Prev Page</span>
        </Button>

        <div className="flex gap-1">
          {[
            { idx: 0 as const, label: "1. Identity" },
            { idx: 1 as const, label: "2. Carnival Stickers" },
            { idx: 2 as const, label: "3. Activity Stamps" },
          ].map((t) => (
            <button
              key={t.idx}
              type="button"
              onClick={() => setPage(t.idx)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                page === t.idx
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant="ghost"
          disabled={page === 2}
          onClick={() => setPage((p) => (p < 2 ? ((p + 1) as 0 | 1 | 2) : p))}
        >
          <span className="hidden sm:inline">Next Page</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Passport Booklet Container */}
      <div className="rounded-2xl border-2 border-slate-300 bg-[#fdfbf7] shadow-sm overflow-hidden">
        {/* Page 0: Cover & Identity Spread */}
        {page === 0 && (
          <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {/* Left: Metallic Holographic Foil Passport Cover */}
            <div className="relative overflow-hidden holo-foil-circle rounded-none text-slate-950 p-8 flex flex-col justify-between min-h-[340px]">
              <div className="pointer-events-none absolute inset-0 holo-foil-glare" />
              <div className="pointer-events-none absolute inset-0 holo-foil-grain" />
              <div className="relative z-10 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-800">
                  Articon · RSET Kochi
                </p>
                <h2 className="text-2xl font-black tracking-tight text-slate-950">
                  OVERTIME 2026
                </h2>
                <p className="text-xs font-semibold text-slate-800">
                  Three-Day AI Bootcamp Passport
                </p>
              </div>

              <div className="relative z-10 my-6 flex items-center justify-center">
                <div className="rounded-full border-2 border-slate-900/60 bg-white/35 backdrop-blur-xs p-6 shadow-sm">
                  <BookOpen className="h-12 w-12 text-slate-950 stroke-[2]" />
                </div>
              </div>

              <div className="relative z-10 flex items-center justify-between border-t border-slate-900/25 pt-4 text-xs text-slate-900 font-mono">
                <span className="font-bold">PASSPORT NO.</span>
                <span className="font-black">
                  {participant?.current_passport || "UNASSIGNED"}
                </span>
              </div>
            </div>

            {/* Right: Holder Identity Page */}
            <div className="relative p-8 flex flex-col justify-between min-h-[340px]">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-slate-400">
                      Passport Holder
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900">
                      {participant?.full_name || "Loading..."}
                    </h3>
                  </div>
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full holo-foil-circle text-[9px] font-black text-slate-950">
                    <div className="pointer-events-none absolute inset-0 rounded-full holo-foil-glare" />
                    <span className="relative z-10">OVT26</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-slate-400 uppercase tracking-wider">
                      Registration ID
                    </p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      {participant?.registration_id || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 uppercase tracking-wider">
                      Total Points
                    </p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {totalPoints} pts
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-slate-400 uppercase tracking-wider">
                      Institution
                    </p>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {participant?.college || "—"}
                    </p>
                  </div>
                </div>

                {participant?.current_passport && passportQrSvg && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div
                      className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg border border-slate-100 [&>svg]:h-full [&>svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: passportQrSvg }}
                    />
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        Digital Passport QR
                      </p>
                      <p className="font-mono text-slate-600">
                        {participant.current_passport}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Scannable at Carnival &amp; Activity desks
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-slate-300 pt-3 flex items-center justify-between text-xs text-slate-500">
                <span>Dec 18–20, 2026</span>
                <Button size="sm" variant="outline" onClick={() => setPage(1)}>
                  Open Sticker Pages &rarr;
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Page 1: Carnival Hologram Stickers */}
        {page === 1 && (
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  AI Career Carnival
                </h2>
                <p className="text-xs text-slate-500">
                  Collect Participation, 2nd Place, and 1st Place hologram seals at each stall.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="holo-sticker-first border rounded-full px-2.5 py-0.5 font-semibold">
                  1st Place
                </span>
                <span className="holo-sticker-second border rounded-full px-2.5 py-0.5 font-semibold">
                  2nd Place
                </span>
                <span className="holo-sticker-part border rounded-full px-2.5 py-0.5 font-semibold">
                  Participation
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {stalls.map((stall) => {
                const earnedList = stickersByStall.get(stall.id) || [];
                const hasAny = earnedList.length > 0;
                return (
                  <div
                    key={stall.id}
                    className={cn(
                      "rounded-xl border p-3.5 bg-white space-y-2.5",
                      hasAny
                        ? "border-slate-300 shadow-xs"
                        : "border-dashed border-slate-300 opacity-75"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {hasAny ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                        )}
                        <p className="text-sm font-medium text-slate-900">
                          #{stall.stall_number} {stall.role_title}
                        </p>
                      </div>
                    </div>

                    {hasAny ? (
                      <div className="flex flex-wrap gap-3 pt-1">
                        {earnedList.map((comp, idx) => (
                          <HologramSealSticker
                            key={comp.id}
                            tierCode={comp.performance_tiers?.code}
                            tierLabel={
                              comp.performance_tiers?.label || "Participation"
                            }
                            points={comp.points_awarded}
                            stallNumber={stall.stall_number}
                            recordedAt={comp.recorded_at}
                            index={idx}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        Empty sticker slot
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Page 2: Workshops & Activity Stamp Log */}
        {page === 2 && (
          <div className="p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Workshops, Side Quests &amp; Stamp Log
              </h2>
              <p className="text-xs text-slate-500">
                All verified point-bearing stamps recorded on your passport.
              </p>
            </div>

            {txs.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No stamps recorded yet.
              </p>
            ) : (
              <Card>
                <CardContent className="pt-4 divide-y divide-slate-100">
                  {txs.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium capitalize text-slate-900">
                          {tx.category.replace("_", " ")}
                          {tx.performance_tier
                            ? ` — ${tx.performance_tier}`
                            : ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {new Date(tx.awarded_at).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="success">+{tx.points} pts</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
