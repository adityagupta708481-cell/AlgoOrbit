import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-inner)] text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.975] select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--on-primary)] shadow-sm hover:bg-[var(--primary-hover)] hover:shadow-md [box-shadow:inset_0_1px_0_oklch(1_0_0/0.22),var(--shadow-sm)]",
        secondary:
          "bg-[var(--surface-elevated)] text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border-strong)]",
        outline:
          "border border-[var(--border-strong)] bg-transparent text-[var(--foreground)] hover:bg-[var(--surface)] hover:border-[var(--primary)]/50",
        ghost:
          "bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]",
        danger:
          "bg-[var(--danger)] text-white hover:opacity-90 shadow-sm",
      },
      size: {
        default: "min-h-[40px] px-4 py-2 sm:min-h-[38px]",
        sm: "min-h-[36px] px-3 text-xs sm:min-h-[32px]",
        lg: "min-h-[44px] px-6 text-sm font-semibold",
        icon: "h-10 w-10 sm:h-9 sm:w-9",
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
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Stable-width loading state: keeps exact button width while showing a centered spinner */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <span className="grid place-items-center">
            <span className="col-start-1 row-start-1 inline-flex items-center gap-2 opacity-0">
              {children}
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center justify-center">
              <Loader2 className="h-4 w-4 animate-spin" />
            </span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
