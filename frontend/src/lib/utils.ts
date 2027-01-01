import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "Never";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "Unknown";
  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (diffSeconds < 45) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatFriendlyTimestamp(isoDate: string | null | undefined): string {
  if (!isoDate) return "Not synced yet";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "Unknown date";
  const now = new Date();
  const isSameDay =
    parsed.getDate() === now.getDate() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getFullYear() === now.getFullYear();

  if (isSameDay) {
    return `Today at ${parsed.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getTimeBasedGreeting(name?: string | null): string {
  const hour = new Date().getHours();
  const firstName = name?.trim().split(/\s+/)[0];
  const base =
    hour < 5
      ? "Late-night grind"
      : hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : hour < 22
            ? "Good evening"
            : "Night owl session";
  return firstName ? `${base}, ${firstName}` : base;
}

export function triggerHaptic(pattern: number | number[] = 10): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported vibration errors
    }
  }
}

export async function fireConfetti(intensity: "subtle" | "celebration" = "celebration"): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const confetti = (await import("canvas-confetti")).default;
    if (intensity === "subtle") {
      void confetti({
        particleCount: 38,
        spread: 56,
        origin: { y: 0.72 },
        colors: ["#ea580c", "#fb923c", "#f59e0b", "#71717a"],
        disableForReducedMotion: true,
      });
    } else {
      void confetti({
        particleCount: 75,
        spread: 78,
        origin: { y: 0.65 },
        colors: ["#ea580c", "#fb923c", "#f59e0b", "#71717a", "#ffffff"],
        disableForReducedMotion: true,
      });
    }
  } catch {
    // Ignore confetti loading failure
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  try {
    await navigator.clipboard.writeText(text);
    triggerHaptic(12);
    return true;
  } catch {
    return false;
  }
}
