"use client";

import { useSyncExternalStore } from "react";
import { getServerSoundSnapshot, getSoundSnapshot, play, setLocalMuted, subscribeSound, unlockAudio } from "@/lib/client/sound";

export function useSound() {
  return useSyncExternalStore(subscribeSound, getSoundSnapshot, getServerSoundSnapshot);
}

/** Visible mute toggle for this device. Shows when the admin has muted the party. */
export function MuteButton({ className = "" }: { className?: string }) {
  const s = useSound();
  const audible = s.globalEnabled && !s.localMuted;
  const label = !s.globalEnabled ? "Lyd av (admin)" : s.localMuted ? "Lyd av" : s.unlocked ? "Lyd på" : "Trykk for lyd";

  return (
    <button
      type="button"
      onClick={() => {
        unlockAudio();
        if (!s.globalEnabled) return;
        const next = !s.localMuted;
        setLocalMuted(next);
        if (!next) setTimeout(() => play("ding"), 60);
      }}
      className={`inline-flex items-center gap-1.5 border-2 px-2.5 py-1 text-xs uppercase tracking-wider transition ${
        audible ? "border-gold/60 text-gold hover:bg-gold hover:text-night" : "border-cream/25 text-cream/60 hover:border-cream"
      } ${className}`}
      aria-label={audible ? "Slå av lyden" : "Slå på lyden"}
      aria-pressed={!audible}
      title={label}
    >
      <span aria-hidden className="text-base leading-none">
        {audible ? "🔊" : "🔇"}
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
