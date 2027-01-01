"use client";

import { AnimatePresence, motion } from "framer-motion";
import { WifiOff } from "lucide-react";

import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export function OfflineNotice() {
  const isOnline = useOnlineStatus();

  return (
    <AnimatePresence>
      {!isOnline ? (
        <motion.div
          role="status"
          aria-live="assertive"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="fixed bottom-4 left-1/2 z-[60] flex w-fit -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--warning)]/40 bg-[var(--card)]/95 px-4 py-2 text-xs font-medium text-[var(--foreground)] shadow-lg backdrop-blur-xl"
        >
          <WifiOff className="h-3.5 w-3.5 text-[var(--warning)]" />
          <span>Offline mode — showing cached workspace data</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
