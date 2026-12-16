"use client";

import { useEffect } from "react";
import { unlockAudio } from "@/lib/client/sound";

/** Browsers only allow audio after a user gesture: unlock on the first tap/click/key. */
export function SoundUnlocker() {
  useEffect(() => {
    const unlock = () => unlockAudio();
    const opts = { passive: true } as const;
    window.addEventListener("pointerdown", unlock, opts);
    window.addEventListener("keydown", unlock, opts);
    window.addEventListener("touchend", unlock, opts);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchend", unlock);
    };
  }, []);
  return null;
}
