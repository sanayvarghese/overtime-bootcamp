import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-10 w-full rounded-xl border border-[rgba(42,30,70,0.16)] bg-white/85 px-3.5 py-2 text-sm text-[#16141f] shadow-[inset_0_1px_2px_rgba(35,19,78,.04)] backdrop-blur transition placeholder:text-[#5a566b]/60 focus-visible:border-[#7431c5] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#7431c5]/15 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
