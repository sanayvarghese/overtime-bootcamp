import type { StallStatus } from "@/lib/carnival-types";

export const statusLabels: Record<StallStatus, string> = {
  open: "Open",
  in_session: "In session",
  closed: "Closed",
};

export const pinColors: Record<StallStatus, string> = {
  open: "bg-emerald-600 border-emerald-200 text-white",
  in_session: "bg-amber-500 border-amber-200 text-white",
  closed: "bg-slate-500 border-slate-200 text-white",
};

export function statusVariant(status: StallStatus) {
  return status === "open"
    ? "success"
    : status === "in_session"
      ? "warning"
      : "secondary";
}
