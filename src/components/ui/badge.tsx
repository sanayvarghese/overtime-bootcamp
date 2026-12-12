import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants: Record<string, string> = {
  default:
    "border border-transparent bg-[linear-gradient(113deg,#492074,#271444_56%,#3a2374)] text-white shadow-[0_4px_12px_-6px_rgba(35,19,78,.55)]",
  secondary:
    "border border-[rgba(42,30,70,0.14)] bg-[#f7f5fc] text-[#23134e]",
  success: "border border-emerald-200/80 bg-emerald-50/90 text-emerald-800",
  warning: "border border-amber-200/80 bg-amber-50/90 text-amber-800",
  danger: "border border-rose-200/80 bg-rose-50/90 text-rose-800",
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
