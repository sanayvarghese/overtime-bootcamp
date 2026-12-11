import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[13px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "btn-iridescent btn-sheen",
        secondary:
          "border border-violet-100 bg-violet-50 text-violet-900 hover:bg-violet-100",
        outline:
          "border border-violet-200/70 bg-white/60 text-slate-800 backdrop-blur transition-colors hover:border-violet-300 hover:bg-white",
        destructive:
          "relative overflow-hidden bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-[0_10px_24px_-10px_rgba(225,29,72,.6)] hover:brightness-105",
        ghost:
          "text-slate-600 hover:bg-violet-50 hover:text-violet-900",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-6 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
