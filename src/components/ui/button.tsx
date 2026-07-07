import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 ring-offset-paper disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        default: "bg-ink-950 text-paper hover:bg-ink-700 active:scale-[0.98]",
        ember:
          "bg-[linear-gradient(120deg,#F4581C,#FF8A2E)] text-white shadow-[0_10px_28px_-10px_rgba(244,88,28,0.55)] hover:brightness-105 active:scale-[0.98]",
        secondary: "border border-hairline bg-white text-ink-950 hover:bg-paper-soft",
        outline: "border border-ink-950/20 bg-transparent text-ink-950 hover:bg-ink-950/5",
        ghost: "text-ink-950/60 hover:bg-ink-950/5 hover:text-ink-950",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 px-4 text-sm",
        lg: "h-13 min-h-[52px] px-7 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  ),
);

Button.displayName = "Button";

export { Button, buttonVariants };
