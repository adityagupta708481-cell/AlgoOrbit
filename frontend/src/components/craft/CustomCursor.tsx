"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

import { usePreferences } from "@/hooks/usePreferences";

/** Optional precision orbital cursor ring for desktop fine pointers */
export function CustomCursor() {
  const { customCursorEnabled } = usePreferences();
  const [visible, setVisible] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const visibleRef = useRef(false);
  const interactiveRef = useRef(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const x = useSpring(mouseX, { stiffness: 500, damping: 38, mass: 0.35 });
  const y = useSpring(mouseY, { stiffness: 500, damping: 38, mass: 0.35 });

  useEffect(() => {
    if (!customCursorEnabled) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const handleMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }
      const target = e.target as HTMLElement | null;
      const nextInteractive = Boolean(
        target?.closest("a, button, input, select, textarea, [role='button']"),
      );
      if (nextInteractive !== interactiveRef.current) {
        interactiveRef.current = nextInteractive;
        setInteractive(nextInteractive);
      }
    };
    const handleLeave = () => {
      if (visibleRef.current) {
        visibleRef.current = false;
        setVisible(false);
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("pointerleave", handleLeave);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerleave", handleLeave);
    };
  }, [customCursorEnabled, mouseX, mouseY]);

  if (!customCursorEnabled || !visible) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ x, y }}
      animate={{
        scale: interactive ? 1.55 : 1,
        opacity: visible ? 0.85 : 0,
      }}
      transition={{ duration: 0.14 }}
      className="pointer-events-none fixed top-0 left-0 z-[9998] -mt-3 -ml-3 h-6 w-6 rounded-full border border-[var(--primary)] bg-[var(--primary-soft)] mix-blend-screen"
    />
  );
}
