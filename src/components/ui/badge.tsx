import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants: Record<string, string> = {
  default:
    "bg-[linear-gradient(135deg,#5b21b6,#7c3aed_55%,#a21caf)] text-white shadow-[0_6px_14px_-8px_rgba(124,58,237,.7)]",
  secondary: "border border-violet-100 bg-violet-50 text-violet-700",
  success: "border border-emerald-200/70 bg-emerald-50 text-emerald-700",
  warning: "border border-amber-200/70 bg-amber-50 text-amber-700",
  danger: "border border-rose-200/70 bg-rose-50 text-rose-700",
};

export function Badge({
  className,
  variant = "secondary",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: keyof typeof badgeVariants;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
