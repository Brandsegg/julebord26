"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PartyState } from "@/lib/types";
import { setGlobalSound } from "./sound";
import { browserSupabase } from "./supabase";

export type LiveStatus = "connecting" | "live" | "offline";

/** How often to refetch anyway, even when Realtime looks healthy. */
const SAFETY_POLL_MS = 20_000;
/** Polling interval when Realtime is unavailable. */
const FALLBACK_POLL_MS = 4_000;

/**
 * Shared party state, kept fresh by:
 *  1. Supabase Realtime: any change bumps `party_sessions.version` → refetch,
 *  2. refetch on reconnect / tab focus / network "online",
 *  3. polling as a safety net (fast when Realtime is down).
 * Use ONCE per page and pass the result down.
 */
export function useParty() {
  const [state, setState] = useState<PartyState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveStatus>("connecting");

  const offset = useRef(0);
  const seq = useRef(0);
  const applied = useRef(0);
  const lastAttempt = useRef(0);
  const liveRef = useRef<LiveStatus>("connecting");
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const refresh = useCallback(async (): Promise<void> => {
    // Coalesce bursts: at most one request in flight plus one queued.
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const run = async () => {
      const mySeq = ++seq.current;
      const t0 = Date.now();
      lastAttempt.current = t0;
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? `Server error (${res.status})`);
        const data = body as PartyState;
        if (mySeq <= applied.current) return;
        applied.current = mySeq;
        const t1 = Date.now();
        offset.current = data.serverTime - (t0 + t1) / 2;
        setGlobalSound(data.session.soundEnabled);
        setState(data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Får ikke kontakt med serveren. Prøver igjen…");
      }
    };
    inFlight.current = (async () => {
      do {
        again.current = false;
        await run();
      } while (again.current);
      inFlight.current = null;
    })();
    return inFlight.current;
  }, []);

  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(debounce);
      // Small random jitter so 15 phones don't hit the API in the same millisecond.
      debounce = setTimeout(() => void refresh(), 120 + Math.random() * 280);
    };
    const setStatus = (s: LiveStatus) => {
      liveRef.current = s;
      setLive(s);
    };

    void refresh();

    const sb = browserSupabase();
    const channel = sb
      ?.channel(`party-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "party_sessions" }, schedule)
      .subscribe((rawStatus) => {
        const status = String(rawStatus);
        if (status === "SUBSCRIBED") {
          setStatus("live");
          schedule(); // catch anything missed while disconnected
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setStatus("offline");
        }
      });
    if (!sb) setStatus("offline");

    const poll = setInterval(() => {
      const quiet = Date.now() - lastAttempt.current;
      if (liveRef.current !== "live" ? quiet >= FALLBACK_POLL_MS - 100 : quiet >= SAFETY_POLL_MS) void refresh();
    }, 1000);

    const wake = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(debounce);
      clearInterval(poll);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", onVisible);
      if (sb && channel) void sb.removeChannel(channel);
    };
  }, [refresh]);

  /** Current time on the server's clock (for synchronised animations). */
  const serverNow = useCallback(() => Date.now() + offset.current, []);

  return { state, error, live, refresh, serverNow };
}
