"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { Check, Copy, FileText, Upload, X } from "lucide-react";

import { cn, copyToClipboard, triggerHaptic } from "@/lib/utils";

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 240,
  damping: 26,
  mass: 0.9,
};

/** Word-by-word masked reveal for editorial headlines */
export function TextReveal({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const words = text.split(" ");
  return (
    <span className={cn("inline-flex flex-wrap gap-x-[0.26em]", className)}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden py-[0.04em]">
          <motion.span
            className="inline-block"
            initial={{ y: "105%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{
              ...SPRING_GENTLE,
              delay: delay + idx * 0.045,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Spring-interpolated rolling tabular number counter */
export function RollingNumber({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  className?: string;
}) {
  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, { stiffness: 120, damping: 22, mass: 0.8 });
  const [display, setDisplay] = useState<string>(() =>
    Number.isFinite(value) ? value.toFixed(decimals) : "0",
  );

  useEffect(() => {
    motionVal.set(Number.isFinite(value) ? value : 0);
  }, [value, motionVal]);

  useEffect(() => {
    return springVal.on("change", (latest) => {
      setDisplay(latest.toFixed(decimals));
    });
  }, [springVal, decimals]);

  return (
    <span className={cn("font-mono-num", className)}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/** Top viewport scroll progress bar */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 30, restDelta: 0.001 });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[var(--primary)] via-[var(--accent)] to-[var(--primary)]"
    />
  );
}

/** Magnetic pointer-attracted wrapper for primary CTAs */
export function MagneticButton({
  children,
  className,
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, SPRING_SNAPPY);
  const sy = useSpring(y, SPRING_SNAPPY);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * strength);
    y.set(dy * strength);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={cn("inline-block", className)}
    >
      {children}
    </motion.div>
  );
}

/** Card with radial cursor spotlight + frosted glass depth */
export function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, var(--primary-soft), transparent 72%)`;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseX.set(-300);
        mouseY.set(-300);
      }}
      className={cn(
        "group relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card-translucent)] backdrop-blur-xl transition-colors hover:border-[var(--border-strong)]",
        className,
      )}
      style={{ boxShadow: "var(--inner-highlight), var(--shadow-sm)" }}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlight }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/** 3D perspective tilt card for hero & feature showcases */
export function TiltCard({
  children,
  className,
  maxTilt = 7,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(y, [0, 1], [maxTilt, -maxTilt]), SPRING_SNAPPY);
  const rotateY = useSpring(useTransform(x, [0, 1], [-maxTilt, maxTilt]), SPRING_SNAPPY);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width);
    y.set((e.clientY - rect.top) / rect.height);
  };

  const handleLeave = () => {
    x.set(0.5);
    y.set(0.5);
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1000,
        transformStyle: "preserve-3d",
      }}
      className={cn("will-change-transform", className)}
    >
      {children}
    </motion.div>
  );
}

/** Staggered entrance list container + item */
export function StaggerContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: { opacity: 1, y: 0, transition: SPRING_GENTLE },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Route / View Page Transition wrapper */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Copy-to-clipboard button with morphing check + "Copied!" feedback */
export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? "Copied to clipboard" : `${label}: ${value}`}
      className={cn(
        "inline-flex min-h-[28px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)]/80 px-2 py-1 text-[11px] font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)] active:scale-95",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="copied"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1 text-[var(--success)]"
          >
            <Check className="h-3 w-3" />
            <span>Copied!</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1"
          >
            <Copy className="h-3 w-3" />
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/** Interactive Before / After Comparison Slider */
export function BeforeAfterSlider({
  beforeTitle,
  afterTitle,
  beforeContent,
  afterContent,
}: {
  beforeTitle: string;
  afterTitle: string;
  beforeContent: ReactNode;
  afterContent: ReactNode;
}) {
  const [position, setPosition] = useState(52);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    setPosition(Math.round(pct));
  };

  return (
    <div
      ref={containerRef}
      className="relative select-none overflow-hidden rounded-[var(--radius-outer)] border border-[var(--border)] bg-[var(--card)]"
      style={{ boxShadow: "var(--inner-highlight), var(--shadow-md)" }}
    >
      {/* After Layer (Full width underneath) */}
      <div className="p-6 sm:p-8">
        <div className="mb-3 flex items-center justify-end">
          <span className="font-mono-num rounded-full border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
            {afterTitle}
          </span>
        </div>
        {afterContent}
      </div>

      {/* Before Layer (Clipped from right) */}
      <div
        className="pointer-events-none absolute inset-0 bg-[var(--surface)] p-6 sm:p-8"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <div className="mb-3 flex items-center justify-start">
          <span className="font-mono-num rounded-full border border-[var(--border-strong)] bg-[var(--muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted-foreground)]">
            {beforeTitle}
          </span>
        </div>
        {beforeContent}
      </div>

      {/* Divider & Draggable Handle */}
      <div
        style={{ left: `${position}%` }}
        className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-[var(--primary)]"
      >
        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[var(--primary)] bg-[var(--card)] text-[var(--primary)] shadow-md">
          <span className="font-mono-num text-[10px] font-bold">⇄</span>
        </div>
      </div>

      {/* Accessible Range Input Overlay */}
      <input
        type="range"
        min={8}
        max={92}
        value={position}
        aria-label="Compare before and after placement workflow"
        onChange={(e) => {
          setPosition(Number(e.target.value));
          triggerHaptic(5);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) updateFromClientX(e.clientX);
        }}
        className="absolute inset-0 z-30 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

/** Drag-and-drop file uploader with instant preview */
export interface UploadedPreviewFile {
  name: string;
  size: number;
  previewText: string;
}

export function FileDropzone({
  label = "Drop study notes or resume (.md, .txt, .json)",
  accept = ".md,.txt,.json,.csv",
  onFileLoaded,
}: {
  label?: string;
  accept?: string;
  onFileLoaded: (file: UploadedPreviewFile) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<UploadedPreviewFile | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const loaded: UploadedPreviewFile = {
        name: file.name,
        size: file.size,
        previewText: content.slice(0, 1200),
      };
      setPreview(loaded);
      onFileLoaded(loaded);
      triggerHaptic(12);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div className="space-y-2.5">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-inner)] border border-dashed px-4 py-5 text-center transition-colors",
          dragging
            ? "border-[var(--primary)] bg-[var(--primary-soft)]"
            : "border-[var(--border-strong)] bg-[var(--surface)]/50 hover:border-[var(--primary)]/60",
        )}
      >
        <Upload className="h-4 w-4 text-[var(--primary)]" />
        <p className="text-xs font-medium text-[var(--foreground)]">{label}</p>
        <p className="text-[11px] text-[var(--muted-foreground)]">
          Click to browse or drag &amp; drop a file here
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
          }}
        />
      </div>

      {preview ? (
        <div className="rounded-[var(--radius-inner)] border border-[var(--border)] bg-[var(--surface)]/80 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
              <span className="truncate font-medium">{preview.name}</span>
              <span className="font-mono-num shrink-0 text-[10px] text-[var(--muted-foreground)]">
                {(preview.size / 1024).toFixed(1)} KB
              </span>
            </div>
            <button
              type="button"
              aria-label="Remove uploaded file preview"
              onClick={() => setPreview(null)}
              className="rounded p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <pre className="font-mono-num mt-2 max-h-24 overflow-y-auto whitespace-pre-wrap rounded bg-[var(--canvas)]/70 p-2 text-[11px] text-[var(--muted-foreground)]">
            {preview.previewText || "(Empty file)"}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
