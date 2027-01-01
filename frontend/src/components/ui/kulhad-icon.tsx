import type { SVGProps } from "react";

/**
 * Minimalist terracotta kulhad (clay chai cup) icon with rising steam wisps.
 * Inherits currentColor and sizing classes just like lucide-react icons.
 */
export function KulhadIcon({ className = "h-4 w-4", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Rising chai steam */}
      <path d="M9.5 3.5c0 1.2-.9 1.6-.9 2.7" />
      <path d="M14.5 3.5c0 1.2-.9 1.6-.9 2.7" />
      {/* Kulhad tapered clay cup rim & body */}
      <path d="M5.5 9h13l-1.5 9.8a2 2 0 0 1-2 1.7H9a2 2 0 0 1-2-1.7L5.5 9Z" />
      {/* Traditional clay ridge band */}
      <path d="M6.4 13.5h11.2" />
    </svg>
  );
}
