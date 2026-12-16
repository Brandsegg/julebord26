"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { errorMessage } from "@/lib/client/api";
import { play } from "@/lib/client/sound";
import type { LiveStatus } from "@/lib/client/useParty";
import { MuteButton } from "./MuteButton";
import { Snow } from "./Snow";

// ─── Button ───────────────────────────────────────────────────────────────────

export type ButtonVariant = "gold" | "wine" | "pine" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

const VARIANTS: Record<ButtonVariant, string> = {
  gold: "bg-gold text-night hover:bg-cream",
  wine: "bg-wine text-cream hover:bg-candy",
  pine: "bg-holly text-cream hover:bg-[#25a066]",
  ghost: "border-2 border-cream/35 text-cream hover:border-gold hover:text-gold",
  danger: "bg-candy text-night hover:bg-cream",
};
const SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-6 py-3.5 text-lg",
  xl: "px-8 py-5 text-2xl md:text-3xl",
};

export function buttonClass(variant: ButtonVariant = "gold", size: ButtonSize = "md", extra = "") {
  return [
    "inline-flex select-none items-center justify-center gap-2 font-display uppercase tracking-wide leading-none",
    "transition-transform duration-100 hover:-rotate-1 active:translate-y-0.5 active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-40",
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(" ");
}

export function Button({
  variant = "gold",
  size = "md",
  className = "",
  busy = false,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} className={buttonClass(variant, size, className)}>
      {busy ? <span className="inline-block animate-spin">✻</span> : null}
      {children}
    </button>
  );
}

/** Two-step button: first click asks, second click confirms (auto-cancels after 5 s). */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Yes, do it",
  variant = "ghost",
  size = "md",
  disabled,
  busy,
}: {
  onConfirm: () => void;
  children: ReactNode;
  confirmLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  busy?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 5000);
    return () => clearTimeout(t);
  }, [asking]);

  if (!asking) {
    return (
      <Button variant={variant} size={size} disabled={disabled} busy={busy} onClick={() => setAsking(true)}>
        {children}
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        variant="danger"
        size={size}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="ghost" size={size} onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}

// ─── Async action helper (prevents double clicks, surfaces errors) ────────────

export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function run(key: string, fn: () => Promise<unknown>): Promise<boolean> {
    if (lock.current) return false;
    lock.current = true;
    setBusy(key);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      play("bonk");
      return false;
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return { busy, error, setError, run };
}

// ─── Small pieces ─────────────────────────────────────────────────────────────

export function ErrorNote({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex animate-shake items-start gap-3 border-l-4 border-candy bg-candy/15 px-4 py-3 text-base text-cream">
      <span aria-hidden>⚠️</span>
      <span className="flex-1">{children}</span>
      {onClose ? (
        <button type="button" onClick={onClose} className="text-cream/60 hover:text-cream" aria-label="Dismiss">
          ✕
        </button>
      ) : null}
    </div>
  );
}

export function Tag({ children, tone = "gold", className = "" }: { children: ReactNode; tone?: "gold" | "wine" | "pine" | "dim"; className?: string }) {
  const tones = {
    gold: "bg-gold text-night",
    wine: "bg-wine text-cream",
    pine: "bg-holly text-cream",
    dim: "bg-ash text-cream/70",
  };
  return <span className={`inline-block px-2 py-0.5 font-display text-[0.7rem] uppercase tracking-wider ${tones[tone]} ${className}`}>{children}</span>;
}

export function LiveBadge({ live }: { live: LiveStatus }) {
  const label = live === "live" ? "Live" : live === "connecting" ? "Connecting" : "Reconnecting";
  const dot = live === "live" ? "bg-holly" : live === "connecting" ? "bg-gold" : "bg-candy animate-pulse";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-cream/60" title="Realtime connection">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export function Loading({ label = "Warming up the mulled wine…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-4 text-cream/70">
      <span className="animate-wobble text-6xl">🎄</span>
      <p className="font-display uppercase tracking-wide">{label}</p>
    </div>
  );
}

// ─── Page shell ───────────────────────────────────────────────────────────────

export function Shell({
  children,
  live,
  back = { href: "/", label: "Home" },
  title,
  snow = true,
  className = "",
}: {
  children: ReactNode;
  live?: LiveStatus;
  back?: { href: string; label: string } | null;
  title?: ReactNode;
  snow?: boolean;
  className?: string;
}) {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      {snow ? <Snow /> : null}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {back ? (
            <Link href={back.href} className="shrink-0 font-display text-sm uppercase tracking-wide text-cream/70 hover:text-gold">
              ← {back.label}
            </Link>
          ) : null}
          {title ? <div className="truncate font-display text-sm uppercase tracking-wide text-gold">{title}</div> : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {live ? <LiveBadge live={live} /> : null}
          <MuteButton />
        </div>
      </header>
      <main className={`relative z-10 ${className}`}>{children}</main>
    </div>
  );
}
