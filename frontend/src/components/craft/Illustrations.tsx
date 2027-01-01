"use client";

import { motion } from "framer-motion";

/** Custom SVG line-drawing illustration for empty states */
export function OrbitEmptyIllustration({ className = "h-28 w-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" className={className} aria-hidden="true">
      <motion.circle
        cx="70"
        cy="70"
        r="52"
        stroke="var(--border-strong)"
        strokeWidth="1.2"
        strokeDasharray="4 6"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: "easeOut" }}
      />
      <motion.ellipse
        cx="70"
        cy="70"
        rx="56"
        ry="24"
        transform="rotate(-24 70 70)"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeOpacity="0.7"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.circle
        cx="70"
        cy="70"
        r="16"
        fill="var(--primary-soft)"
        stroke="var(--primary)"
        strokeWidth="1.8"
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.5 }}
      />
      <motion.circle
        cx="116"
        cy="49"
        r="5"
        fill="var(--primary)"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.65, type: "spring", stiffness: 320, damping: 18 }}
      />
      <motion.circle
        cx="26"
        cy="92"
        r="3.5"
        fill="var(--success)"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.8, type: "spring", stiffness: 320, damping: 18 }}
      />
    </svg>
  );
}

/** Custom SVG line-drawing illustration for 404 Lost in Orbit */
export function Orbit404Illustration({ className = "h-36 w-52" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 140" fill="none" className={className} aria-hidden="true">
      <motion.ellipse
        cx="110"
        cy="74"
        rx="92"
        ry="32"
        transform="rotate(-14 110 74)"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeDasharray="6 6"
        strokeOpacity="0.65"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.3, ease: "easeOut" }}
      />
      <motion.circle
        cx="110"
        cy="74"
        r="28"
        fill="var(--primary-soft)"
        stroke="var(--primary)"
        strokeWidth="2"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
      />
      <text
        x="110"
        y="80"
        textAnchor="middle"
        fill="var(--foreground)"
        fontFamily="JetBrains Mono, monospace"
        fontSize="16"
        fontWeight="700"
      >
        404
      </text>
      <motion.circle
        cx="188"
        cy="54"
        r="6"
        fill="var(--primary)"
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="34" cy="96" r="3.5" fill="var(--muted-foreground)" opacity="0.6" />
      <circle cx="52" cy="34" r="2.5" fill="var(--primary)" opacity="0.5" />
    </svg>
  );
}
