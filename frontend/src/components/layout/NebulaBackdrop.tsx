"use client";

/**
 * Calm Architectural Obsidian & Porcelain Ambient Backdrop.
 * Uses pure CSS radial gradients (no full-screen blur filters) for zero GPU lag.
 */
export function NebulaBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Top-center subtle Electric Indigo atmospheric aura */}
      <div
        className="absolute inset-0 opacity-60 dark:opacity-50"
        style={{
          background:
            "radial-gradient(ellipse 68% 44% at 50% 0%, var(--primary-glow) 0%, transparent 68%)",
        }}
      />
      {/* Bottom-right whisper cyan glow */}
      <div
        className="absolute inset-0 opacity-45 dark:opacity-35"
        style={{
          background:
            "radial-gradient(ellipse 46% 38% at 96% 96%, var(--accent-soft) 0%, transparent 66%)",
        }}
      />
      {/* Subtle masked architectural grid */}
      <div
        className="bg-grid-architectural absolute inset-0 opacity-70"
        style={{
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 18%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 18%, black 35%, transparent 100%)",
        }}
      />
    </div>
  );
}
