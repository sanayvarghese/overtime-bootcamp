import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7431c5]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "btn-iridescent btn-sheen",
        secondary:
          "border border-[rgba(42,30,70,0.14)] bg-[#f7f5fc] text-[#23134e] hover:bg-[#efeafa]",
        outline:
          "border border-[rgba(111,93,146,0.32)] bg-[#fcf9ff]/90 text-[#3a2852] backdrop-blur transition-colors hover:border-[#7431c5]/45 hover:bg-white",
        destructive:
          "relative overflow-hidden bg-gradient-to-br from-[#d9048e] to-[#9e0b3c] text-white shadow-[0_8px_20px_-8px_rgba(158,11,60,.55)] hover:brightness-105",
        ghost:
          "text-[#5a566b] hover:bg-[#f7f5fc] hover:text-[#16141f]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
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
