import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "border-[var(--primary)]/30 bg-[var(--primary-soft)] text-[var(--primary)]",
        secondary: "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]",
        success: "border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]",
        warning: "border-[var(--warning)]/35 bg-[var(--warning-soft)] text-[var(--warning)]",
        danger: "border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
