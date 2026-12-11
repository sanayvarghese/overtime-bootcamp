"use client";

import { useId } from "react";
import { Award, Medal, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

interface HologramSealStickerProps {
  tierCode?: string;
  tierLabel: string;
  points: number;
  stallNumber: number;
  recordedAt?: string;
  index?: number;
}

const ROTATIONS = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3"];

export function HologramSealSticker({
  tierCode,
  tierLabel,
  points,
  stallNumber,
  recordedAt,
  index = 0,
}: HologramSealStickerProps) {
  const pathId = useId().replace(/:/g, "");
  const shortRank =
    tierCode === "first_place"
      ? "1ST"
      : tierCode === "second_place"
        ? "2ND"
        : "PASS";

  const ringText = `OVERTIME 2026 • STALL #${stallNumber} • ${tierLabel.toUpperCase()} • `;

  return (
    <div
      title={recordedAt ? new Date(recordedAt).toLocaleString() : tierLabel}
      className={cn(
        "relative inline-flex h-24 w-24 shrink-0 select-none items-center justify-center rounded-full holo-foil-circle transition-transform hover:scale-105",
        ROTATIONS[index % ROTATIONS.length]
      )}
    >
      {/* Moving specular sheen & metallic grain */}
      <div className="pointer-events-none absolute inset-0 rounded-full holo-foil-glare" />
      <div className="pointer-events-none absolute inset-0 rounded-full holo-foil-grain" />

      {/* Circular rim text & inner etched ring */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <path
            id={`rim-${pathId}`}
            d="M 50,50 m -39,0 a 39,39 0 1,1 78,0 a 39,39 0 1,1 -78,0"
          />
        </defs>
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="rgba(15,23,42,0.55)"
          strokeWidth="1"
        />
        <circle
          cx="50"
          cy="50"
          r="31"
          fill="none"
          stroke="rgba(15,23,42,0.45)"
          strokeWidth="0.9"
        />
        <text
          fill="#0f172a"
          fontSize="6.4"
          fontWeight="700"
          letterSpacing="1.2"
        >
          <textPath href={`#rim-${pathId}`} startOffset="0%">
            {ringText}
          </textPath>
        </text>
      </svg>

      {/* Center etched emblem + bold rank/points */}
      <div className="relative z-10 flex flex-col items-center justify-center text-slate-950 leading-none">
        {tierCode === "first_place" ? (
          <Trophy className="h-4 w-4 mb-0.5 stroke-[2.2]" />
        ) : tierCode === "second_place" ? (
          <Medal className="h-4 w-4 mb-0.5 stroke-[2.2]" />
        ) : (
          <Award className="h-4 w-4 mb-0.5 stroke-[2.2]" />
        )}
        <span className="text-sm font-black tracking-tight">{shortRank}</span>
        <span className="text-[10px] font-bold">+{points} PTS</span>
      </div>
    </div>
  );
}
