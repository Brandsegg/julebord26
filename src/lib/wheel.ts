// Pure roulette-wheel geometry, shared by the server (to pick spin parameters)
// and every client (to animate identically).
//
// Conventions: angles in degrees, measured clockwise from 12 o'clock. Segment i
// spans [i·seg, (i+1)·seg) on the wheel. The pointer sits at the top. Rotating
// the wheel clockwise by R puts wheel angle (−R mod 360) under the pointer.

export interface SpinParams {
  candidateCount: number;
  winnerIndex: number;
  /** Where inside the winning segment to stop, 0..1 (kept away from the edges). */
  landingOffset: number;
  extraTurns: number;
  durationMs: number;
}

export function segmentAngle(n: number): number {
  return 360 / Math.max(1, n);
}

/** Total clockwise rotation at which the wheel comes to rest. */
export function finalRotation(p: SpinParams): number {
  const seg = segmentAngle(p.candidateCount);
  const target = (p.winnerIndex + p.landingOffset) * seg; // wheel angle that must end under the pointer
  return 360 * p.extraTurns + ((360 - target) % 360 + 360) % 360;
}

/** Ease-out (quartic): fast start, long dramatic slowdown. */
export function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 4);
}

export function rotationAt(p: SpinParams, elapsedMs: number): number {
  if (p.durationMs <= 0) return finalRotation(p);
  return finalRotation(p) * easeOut(elapsedMs / p.durationMs);
}

/** Index of the segment currently under the pointer. */
export function segmentUnderPointer(rotation: number, n: number): number {
  if (n <= 0) return -1;
  const seg = segmentAngle(n);
  const wheelAngle = ((-rotation % 360) + 360) % 360;
  return Math.min(n - 1, Math.floor(wheelAngle / seg));
}

/** Spin parameters chosen by the server. `rand(n)` returns an integer in [0, n). */
export function chooseSpin(candidateCount: number, rand: (n: number) => number): SpinParams {
  if (candidateCount < 1) throw new Error("No candidates");
  if (candidateCount === 1) {
    return { candidateCount, winnerIndex: 0, landingOffset: 0.5, extraTurns: 2, durationMs: 3500 };
  }
  return {
    candidateCount,
    winnerIndex: rand(candidateCount),
    landingOffset: 0.2 + rand(601) / 1000, // 0.20 .. 0.80
    extraTurns: 6 + rand(4),
    durationMs: 8500 + rand(2500),
  };
}
