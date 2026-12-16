"use client";

import { useEffect, useState } from "react";
import type { MeResponse } from "@/lib/types";
import { api, errorMessage } from "./api";
import { getDeviceId } from "./device";

/** This phone's attendee + own ratings. Refetches whenever the party version changes. */
export function useMe(version: number | undefined) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api<MeResponse>("/api/tasting/me", { headers: { "x-device-id": getDeviceId() } }).then(
      (data) => {
        if (!alive) return;
        setMe(data);
        setError(null);
      },
      (e) => {
        if (alive) setError(errorMessage(e));
      },
    );
    return () => {
      alive = false;
    };
  }, [version]);

  return { me, setMe, error };
}
