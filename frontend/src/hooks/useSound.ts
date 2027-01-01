"use client";

import { useCallback, useRef } from "react";

export type SoundKind = "click" | "pop" | "success" | "chime" | "celebrate" | "error";

export function useSoundEngine(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);

  const play = useCallback(
    (kind: SoundKind = "click") => {
      if (!enabled || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        if (!ctxRef.current) {
          ctxRef.current = new AudioCtx();
        }
        const ctx = ctxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

        const now = ctx.currentTime;
        const playTone = (
          freq: number,
          duration: number,
          delay = 0,
          type: OscillatorType = "sine",
          volume = 0.045,
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + delay);
          gain.gain.setValueAtTime(0.0001, now + delay);
          gain.gain.exponentialRampToValueAtTime(volume, now + delay + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + duration + 0.02);
        };

        switch (kind) {
          case "click":
            playTone(540, 0.05, 0, "triangle", 0.03);
            break;
          case "pop":
            playTone(420, 0.06, 0, "sine", 0.035);
            playTone(640, 0.06, 0.03, "sine", 0.025);
            break;
          case "success":
            playTone(523.25, 0.09, 0, "sine", 0.04);
            playTone(659.25, 0.12, 0.07, "sine", 0.045);
            break;
          case "chime":
            playTone(587.33, 0.1, 0, "sine", 0.035);
            playTone(880, 0.18, 0.08, "sine", 0.035);
            break;
          case "celebrate":
            playTone(523.25, 0.1, 0, "triangle", 0.045);
            playTone(659.25, 0.1, 0.08, "triangle", 0.045);
            playTone(783.99, 0.12, 0.16, "triangle", 0.045);
            playTone(1046.5, 0.24, 0.24, "sine", 0.05);
            break;
          case "error":
            playTone(220, 0.12, 0, "sawtooth", 0.025);
            playTone(185, 0.14, 0.09, "sawtooth", 0.02);
            break;
        }
      } catch {
        // Ignore audio context blocks
      }
    },
    [enabled],
  );

  return { play };
}
