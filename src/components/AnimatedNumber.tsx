"use client";

import { useEffect, useRef, useState } from "react";
import { dec } from "@/lib/format";

/** Number that tweens to new values (for live averages on the big screen). */
export function AnimatedNumber({ value, decimals = 1, className = "" }: { value: number; decimals?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = from + (value - from) * eased;
      current.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{dec(shown, decimals)}</span>;
}
