"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "next-themes";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Toaster } from "sonner";

import { ApiError } from "@/api/client";
import { CustomCursor } from "@/components/craft/CustomCursor";
import { OfflineNotice } from "@/components/craft/OfflineNotice";
import { NebulaBackdrop } from "@/components/layout/NebulaBackdrop";
import { PreferencesProvider } from "@/hooks/usePreferences";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 120_000,
            refetchOnWindowFocus: false,
            retryDelay: 600,
            retry: (failureCount, error) => {
              if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                return false;
              }
              if (error instanceof Error && error.name === "AbortError") {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <PreferencesProvider>
            <Tooltip.Provider delayDuration={180}>
              <NebulaBackdrop />
              <OfflineNotice />
              <CustomCursor />
              <div className="relative z-10 min-h-screen">{children}</div>
              <Toaster
                position="bottom-right"
                richColors
                closeButton
                toastOptions={{
                  className: "glass-surface border border-[var(--border-strong)]",
                }}
              />
            </Tooltip.Provider>
          </PreferencesProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
