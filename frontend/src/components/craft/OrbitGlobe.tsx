"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

interface OrbitNode {
  lat: number;
  lon: number;
  label?: string;
  accent?: boolean;
}

const FEATURED_NODES: OrbitNode[] = [
  { lat: 0.48, lon: 0.2, label: "LeetCode", accent: true },
  { lat: -0.35, lon: 1.5, label: "Codeforces", accent: true },
  { lat: 0.25, lon: 2.8, label: "GitHub", accent: true },
  { lat: -0.45, lon: 4.1, label: "CodeChef", accent: true },
  { lat: 0.62, lon: 5.2, label: "HackerRank", accent: true },
  { lat: -0.1, lon: 0.9, label: "Google" },
  { lat: 0.15, lon: 3.5, label: "Microsoft" },
  { lat: -0.58, lon: 2.2, label: "Atlassian" },
];

/**
 * Interactive 3D Orbital Particle Globe (Editorial Obsidian & Electric Indigo palette).
 * Supports drag-to-rotate with angular momentum, depth sorting, and reduced-motion pause.
 */
export function OrbitGlobe({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const dragRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    rotY: 0.45,
    rotX: 0.22,
    velY: 0.004,
    velX: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDark = resolvedTheme !== "light";

    const points: Array<{ x: number; y: number; z: number }> = [];
    const totalPoints = 200;
    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    for (let i = 0; i < totalPoints; i++) {
      const theta = (2 * Math.PI * i) / goldenRatio;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / totalPoints);
      points.push({
        x: Math.cos(theta) * Math.sin(phi),
        y: Math.cos(phi),
        z: Math.sin(theta) * Math.sin(phi),
      });
    }

    let rafId = 0;
    let width = 360;
    let height = 360;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(240, rect.width);
      height = Math.max(240, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const project = (px: number, py: number, pz: number, rotX: number, rotY: number) => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = px * cosY - pz * sinY;
      const z1 = px * sinY + pz * cosY;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = py * cosX - z1 * sinX;
      const z2 = py * sinX + z1 * cosX;

      const fov = 2.9;
      const scale = fov / (fov - z2);
      const radius = Math.min(width, height) * 0.36;
      return {
        sx: width / 2 + x1 * radius * scale,
        sy: height / 2 + y2 * radius * scale,
        z: z2,
        scale,
      };
    };

    const draw = () => {
      const state = dragRef.current;
      if (!state.dragging && !reducedMotion) {
        state.rotY += state.velY;
        state.rotX += state.velX;
        state.velY = state.velY * 0.96 + 0.0038 * 0.04;
        state.velX *= 0.93;
        state.rotX = Math.max(-0.9, Math.min(0.9, state.rotX));
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const r = Math.min(width, height) * 0.38;

      // Ambient Electric Indigo core glow
      const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 1.25);
      grad.addColorStop(0, isDark ? "rgba(249, 115, 22, 0.22)" : "rgba(234, 88, 12, 0.13)");
      grad.addColorStop(0.55, isDark ? "rgba(161, 161, 170, 0.08)" : "rgba(113, 113, 122, 0.06)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Primary tilted orbital ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.2, r * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? "rgba(251, 146, 60, 0.36)" : "rgba(234, 88, 12, 0.28)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Secondary counter-tilted cyan ring
      ctx.rotate(0.72);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.06, r * 0.26, 0, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? "rgba(161, 161, 170, 0.24)" : "rgba(113, 113, 122, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Sphere lattice particles
      for (const p of points) {
        const proj = project(p.x, p.y, p.z, state.rotX, state.rotY);
        const alpha = Math.max(0.08, Math.min(0.82, (proj.z + 1.1) / 2.1));
        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, Math.max(1, 1.45 * proj.scale), 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(228, 228, 231, ${(alpha * 0.52).toFixed(3)})`
          : `rgba(63, 63, 70, ${(alpha * 0.36).toFixed(3)})`;
        ctx.fill();
      }

      const projectedNodes = FEATURED_NODES.map((n) => {
        const px = Math.cos(n.lat) * Math.cos(n.lon);
        const py = Math.sin(n.lat);
        const pz = Math.cos(n.lat) * Math.sin(n.lon);
        return { ...n, ...project(px, py, pz, state.rotX, state.rotY) };
      }).sort((a, b) => a.z - b.z);

      // Connecting telemetry arcs
      ctx.lineWidth = 0.85;
      for (let i = 0; i < projectedNodes.length; i++) {
        const a = projectedNodes[i];
        const b = projectedNodes[(i + 1) % projectedNodes.length];
        if (!a || !b || a.z < -0.25 || b.z < -0.25) continue;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = isDark ? "rgba(249, 115, 22, 0.26)" : "rgba(234, 88, 12, 0.22)";
        ctx.stroke();
      }

      for (const node of projectedNodes) {
        const isFront = node.z > -0.15;
        const alpha = isFront ? 0.96 : 0.24;
        ctx.beginPath();
        ctx.arc(node.sx, node.sy, node.accent ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = node.accent
          ? isDark
            ? `rgba(251, 146, 60, ${alpha})`
            : `rgba(234, 88, 12, ${alpha})`
          : isDark
            ? `rgba(161, 161, 170, ${alpha})`
            : `rgba(82, 82, 91, ${alpha})`;
        ctx.fill();

        if (isFront && node.label) {
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.fillStyle = isDark
            ? `rgba(244, 244, 245, ${(alpha * 0.92).toFixed(2)})`
            : `rgba(24, 24, 27, ${(alpha * 0.92).toFixed(2)})`;
          ctx.fillText(node.label, node.sx + 8, node.sy + 3.5);
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive 3D orbital placement globe — drag to rotate"
      onPointerDown={(e) => {
        dragRef.current.dragging = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.dragging) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        dragRef.current.rotY += dx * 0.008;
        dragRef.current.rotX = Math.max(-0.9, Math.min(0.9, dragRef.current.rotX + dy * 0.006));
        dragRef.current.velY = dx * 0.004;
        dragRef.current.velX = dy * 0.003;
      }}
      onPointerUp={(e) => {
        dragRef.current.dragging = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      className={className ?? "h-80 w-full cursor-grab active:cursor-grabbing"}
    />
  );
}
