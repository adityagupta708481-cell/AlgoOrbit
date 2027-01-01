"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

/**
 * Scroll-Controlled SVG Line-Drawing & Orbital Telemetry Sequence (#47, #52, #106).
 * As the user scrolls past the workflow section, the orbital trajectory draws itself in real time.
 */
export function ScrollOrbitalSequence() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const pathLength = useTransform(scrollYProgress, [0.1, 0.78], [0, 1]);
  const rotate = useTransform(scrollYProgress, [0, 1], [-18, 22]);
  const satelliteY = useTransform(scrollYProgress, [0, 1], [12, -16]);

  return (
    <div
      ref={ref}
      className="relative mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]/85 p-5"
    >
      <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
        <span className="font-mono-num uppercase tracking-wider">Scroll-Linked Orbit</span>
        <span className="font-mono-num text-[var(--primary)]">4-Stage Pipeline</span>
      </div>

      <motion.svg
        viewBox="0 0 360 120"
        fill="none"
        className="h-28 w-full"
        style={{ y: satelliteY }}
        aria-label="Scroll-controlled orbital placement pipeline diagram"
      >
        <defs>
          <linearGradient id="ao-scroll-grad" x1="0" y1="60" x2="360" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="55%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--success)" />
          </linearGradient>
        </defs>

        {/* Faint base trajectory */}
        <path
          d="M 24 84 C 96 18, 172 104, 248 36 C 286 12, 316 32, 336 60"
          stroke="var(--border-strong)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />

        {/* Scroll-drawn live luminous path */}
        <motion.path
          d="M 24 84 C 96 18, 172 104, 248 36 C 286 12, 316 32, 336 60"
          stroke="url(#ao-scroll-grad)"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ pathLength }}
        />

        {/* Rotating orbital node accent */}
        <motion.g style={{ rotate, transformOrigin: "180px 60px" }}>
          <ellipse
            cx="180"
            cy="60"
            rx="110"
            ry="32"
            stroke="var(--primary)"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
        </motion.g>

        {[
          { x: 24, y: 84, label: "Sync" },
          { x: 132, y: 58, label: "Score" },
          { x: 248, y: 36, label: "Match" },
          { x: 336, y: 60, label: "Offer" },
        ].map((node, idx) => (
          <g key={node.label}>
            <circle
              cx={node.x}
              cy={node.y}
              r="6"
              fill={idx === 3 ? "var(--success)" : "var(--primary)"}
              stroke="var(--card)"
              strokeWidth="2"
            />
            <text
              x={node.x}
              y={node.y + 20}
              textAnchor="middle"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {node.label}
            </text>
          </g>
        ))}
      </motion.svg>
    </div>
  );
}
