"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { useSoundEngine, type SoundKind } from "@/hooks/useSound";
import { fireConfetti, triggerHaptic } from "@/lib/utils";

export type DensityMode = "comfortable" | "compact";

export interface RecentItem {
  href: string;
  label: string;
  category: string;
  visitedAt: number;
}

interface StoredPreferences {
  density: DensityMode;
  soundEnabled: boolean;
  customCursorEnabled: boolean;
  tourCompleted: boolean;
  dismissedHints: string[];
  recentItems: RecentItem[];
}

const STORAGE_KEY = "place-u:prefs:v1";

const DEFAULT_PREFS: StoredPreferences = {
  density: "comfortable",
  soundEnabled: false,
  customCursorEnabled: false,
  tourCompleted: false,
  dismissedHints: [],
  recentItems: [],
};

const KONAMI_SEQUENCE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

interface PreferencesContextValue extends StoredPreferences {
  setDensity: (density: DensityMode) => void;
  toggleDensity: () => void;
  toggleSound: () => void;
  toggleCustomCursor: () => void;
  completeTour: () => void;
  resetTour: () => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  dismissHint: (hintId: string) => void;
  recordRecentItem: (item: Omit<RecentItem, "visitedAt">) => void;
  playSound: (kind?: SoundKind) => void;
  hyperOrbit: boolean;
  triggerEasterEgg: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<StoredPreferences>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [hyperOrbit, setHyperOrbit] = useState(false);
  const konamiIndexRef = useRef(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
        setPrefs({ ...DEFAULT_PREFS, ...parsed });
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.dataset.density = prefs.density;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs, hydrated]);

  useEffect(() => {
    document.documentElement.dataset.hyperOrbit = hyperOrbit ? "true" : "false";
  }, [hyperOrbit]);

  const { play } = useSoundEngine(prefs.soundEnabled);

  const triggerEasterEgg = useCallback(() => {
    setHyperOrbit((prev) => {
      const next = !prev;
      triggerHaptic([20, 40, 20]);
      if (next) {
        void fireConfetti("celebration");
        play("celebrate");
        toast.success("Hyper-Orbit Mode unlocked! Secret magenta telemetry active.", {
          description: "Press the Konami code again or click the logo 5× to restore standard orbit.",
        });
      } else {
        toast.info("Returned to Editorial Obsidian & Electric Indigo orbit.");
      }
      return next;
    });
  }, [play]);

  // Konami Code Easter Egg listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const expected = KONAMI_SEQUENCE[konamiIndexRef.current];
      if (!expected) return;
      if (e.key === expected || e.key.toLowerCase() === expected) {
        konamiIndexRef.current += 1;
        if (konamiIndexRef.current === KONAMI_SEQUENCE.length) {
          konamiIndexRef.current = 0;
          triggerEasterEgg();
        }
      } else {
        konamiIndexRef.current = 0;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerEasterEgg]);

  const setDensity = useCallback((density: DensityMode) => {
    setPrefs((prev) => ({ ...prev, density }));
  }, []);

  const toggleDensity = useCallback(() => {
    setPrefs((prev) => {
      const next: DensityMode = prev.density === "comfortable" ? "compact" : "comfortable";
      toast.info(`Switched to ${next} density.`);
      return { ...prev, density: next };
    });
    triggerHaptic(8);
  }, []);

  const toggleSound = useCallback(() => {
    setPrefs((prev) => {
      const next = !prev.soundEnabled;
      toast.info(next ? "Soft UI sound effects enabled." : "UI sound effects muted.");
      return { ...prev, soundEnabled: next };
    });
  }, []);

  const toggleCustomCursor = useCallback(() => {
    setPrefs((prev) => {
      const next = !prev.customCursorEnabled;
      toast.info(next ? "Precision orbital cursor enabled." : "Default system cursor restored.");
      return { ...prev, customCursorEnabled: next };
    });
  }, []);

  const completeTour = useCallback(() => {
    setTourOpen(false);
    setPrefs((prev) => ({ ...prev, tourCompleted: true }));
  }, []);

  const resetTour = useCallback(() => {
    setPrefs((prev) => ({ ...prev, tourCompleted: false }));
    setTourOpen(true);
  }, []);

  const dismissHint = useCallback((hintId: string) => {
    setPrefs((prev) =>
      prev.dismissedHints.includes(hintId)
        ? prev
        : { ...prev, dismissedHints: [...prev.dismissedHints, hintId] },
    );
  }, []);

  const recordRecentItem = useCallback((item: Omit<RecentItem, "visitedAt">) => {
    setPrefs((prev) => {
      const filtered = prev.recentItems.filter((r) => r.href !== item.href);
      const next = [{ ...item, visitedAt: Date.now() }, ...filtered].slice(0, 6);
      return { ...prev, recentItems: next };
    });
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ...prefs,
      setDensity,
      toggleDensity,
      toggleSound,
      toggleCustomCursor,
      completeTour,
      resetTour,
      tourOpen,
      setTourOpen,
      dismissHint,
      recordRecentItem,
      playSound: play,
      hyperOrbit,
      triggerEasterEgg,
    }),
    [
      prefs,
      setDensity,
      toggleDensity,
      toggleSound,
      toggleCustomCursor,
      completeTour,
      resetTour,
      tourOpen,
      dismissHint,
      recordRecentItem,
      play,
      hyperOrbit,
      triggerEasterEgg,
    ],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
