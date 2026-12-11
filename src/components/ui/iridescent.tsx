import * as React from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Ambient background                                                  */
/* ------------------------------------------------------------------ */

export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[#fbfaff]" />
      <div className="aurora-blob left-[-12%] top-[-14%] h-[46rem] w-[46rem] bg-[radial-gradient(circle,rgba(124,58,237,.16),transparent_62%)]" />
      <div className="aurora-blob bottom-[-18%] right-[-10%] h-[40rem] w-[40rem] bg-[radial-gradient(circle,rgba(192,38,211,.10),transparent_62%)] [animation-delay:-10s]" />
      <div className="grain absolute inset-0" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Iridescent pieces                                                   */
/* ------------------------------------------------------------------ */

export function ChromeOrb({
  size = 96,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("chrome-orb", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function GradientRibbon({ className }: { className?: string }) {
  return <div aria-hidden className={cn("ribbon h-[2px] w-full", className)} />;
}

const tileTones = {
  violet: "",
  magenta: "icon-tile--magenta",
  sunset: "icon-tile--sunset",
  holo: "icon-tile--holo",
  royal: "icon-tile--royal",
} as const;

export function IconTile({
  children,
  tone = "violet",
  size = "md",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof tileTones;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  return (
    <span className={cn("icon-tile", dims, tileTones[tone], className)}>
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  max = 100,
  className,
}: {
  value: number;
  max?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn("progress-track", className)}>
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="max-w-2xl text-[13px] leading-relaxed text-slate-500">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function InstrumentPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-white/70 bg-violet-900/[0.06] shadow-[var(--shadow-ambient)] backdrop-blur-xl",
        className
      )}
    >
      <div className="grid grid-cols-2 gap-px sm:grid-cols-4">{children}</div>
    </div>
  );
}

export function StatCell({
  icon,
  tone = "violet",
  label,
  value,
  sub,
  progress,
  progressMax,
}: {
  icon: React.ReactNode;
  tone?: keyof typeof tileTones;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  progress?: number;
  progressMax?: number;
}) {
  return (
    <div className="bg-white/75 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <IconTile tone={tone} size="sm">
          {icon}
        </IconTile>
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
            {label}
          </p>
          <p className="font-display text-lg font-semibold leading-tight text-slate-900 sm:text-xl">
            {value}
          </p>
          {sub && (
            <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">
              {sub}
            </p>
          )}
        </div>
      </div>
      {typeof progress === "number" && (
        <ProgressBar
          value={progress}
          max={progressMax}
          className="mt-3"
        />
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
      <IconTile tone="violet" size="lg">
        {icon}
      </IconTile>
      <div className="space-y-1">
        <p className="font-display text-sm font-semibold text-slate-900">
          {title}
        </p>
        {description && (
          <p className="mx-auto max-w-sm text-[13px] text-slate-500">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
