"use client";

import { Check, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { IconTile } from "@/components/ui/iridescent";
import { statusLabels, statusVariant } from "@/lib/carnival";
import type { ParticipantStall } from "@/lib/carnival-types";
import { cn } from "@/lib/utils";

export function StallDetail({
  stall,
  variant = "dialog",
}: {
  stall: ParticipantStall;
  variant?: "dialog" | "page";
}) {
  const status = stall.stall_live_status?.status || "closed";

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex items-start justify-between gap-3",
          variant === "dialog" && "pr-10"
        )}
      >
        <div className="flex items-center gap-3">
          <IconTile tone="violet" size="lg">
            <Store className="h-5 w-5" />
          </IconTile>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
              Stall {String(stall.stall_number).padStart(2, "0")}
            </p>
            <h2
              id="stall-dialog-title"
              className={cn(
                "font-display font-semibold tracking-tight text-slate-900",
                variant === "page" ? "text-xl" : "text-lg"
              )}
            >
              {stall.role_title}
            </h2>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={statusVariant(status)}>{statusLabels[status]}</Badge>
        {stall.completed ? (
          <Badge variant="success">
            <Check className="h-3 w-3" />
            Stamped
          </Badge>
        ) : (
          <Badge variant="secondary">Not visited</Badge>
        )}
      </div>

      {(stall.sponsor_name || stall.sponsor_logo_url) && (
        <div className="flex items-center gap-3 rounded-xl bg-violet-50/60 p-3">
          {stall.sponsor_logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={stall.sponsor_logo_url}
              alt={stall.sponsor_name || "Sponsor"}
              className="h-8 w-8 rounded-lg object-contain"
            />
          ) : (
            <span className="bg-grad-primary grid h-8 w-8 place-items-center rounded-lg text-[11px] font-semibold text-white">
              {(stall.sponsor_name || "S")[0]}
            </span>
          )}
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
              Sponsored by
            </p>
            <p className="text-[13px] font-medium text-slate-900">
              {stall.sponsor_name || "Event partner"}
            </p>
          </div>
        </div>
      )}

      <section>
        <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
          About this stall
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
          {stall.description || "An AI career carnival stall."}
        </p>
        {stall.challenge_overview && (
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
            {stall.challenge_overview}
          </p>
        )}
      </section>

      <section>
        <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
          Your progress
        </h3>
        {stall.completed && stall.completion ? (
          <div className="mt-1.5 flex items-center gap-3 rounded-xl bg-emerald-50/70 p-3">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-600 text-white">
              <Check className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-medium text-emerald-900">
                Stamped · +{stall.completion.points} pts
              </p>
              <p className="text-[11px] text-emerald-700">
                {stall.completion.tier || "Completed"}
                {stall.completion.recordedAtLabel
                  ? ` · ${stall.completion.recordedAtLabel}`
                  : ""}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-1.5 text-[13px] text-slate-600">
            Not visited yet. Complete the stall challenge to earn a stamp.
          </p>
        )}
      </section>

      <section>
        <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
          Volunteers
        </h3>
        {stall.volunteers.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {stall.volunteers.map((name) => (
              <Badge key={name} variant="secondary">
                <Users className="h-3 w-3" />
                {name}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="mt-1.5 text-[13px] text-slate-600">
            Volunteers will be assigned.
          </p>
        )}
      </section>

      <section className="grid gap-2 rounded-xl bg-violet-50/50 p-3 text-[12px] text-slate-600 sm:grid-cols-2">
        <p>
          <span className="text-slate-500">Prerequisites:</span>{" "}
          {stall.prerequisites || "None"}
        </p>
        <p>
          <span className="text-slate-500">Timing:</span>{" "}
          {stall.session_timing || "See schedule"}
        </p>
        <p>
          <span className="text-slate-500">Batch:</span>{" "}
          {stall.batch_duration_minutes} mins
        </p>
        <p>
          <span className="text-slate-500">Equipment:</span>{" "}
          {stall.required_equipment || "Provided"}
        </p>
      </section>
    </div>
  );
}
