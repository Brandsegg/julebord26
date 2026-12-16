import { describe, expect, it } from "vitest";
import { chooseSpin, finalRotation, rotationAt, segmentUnderPointer } from "./wheel";

describe("wheel geometry", () => {
  it("always lands on the chosen winner", () => {
    for (let n = 1; n <= 20; n++) {
      for (let w = 0; w < n; w++) {
        for (const offset of [0.2, 0.5, 0.8]) {
          const p = { candidateCount: n, winnerIndex: w, landingOffset: offset, extraTurns: 7, durationMs: 9000 };
          expect(segmentUnderPointer(finalRotation(p), n)).toBe(w);
          expect(segmentUnderPointer(rotationAt(p, 9000), n)).toBe(w);
          expect(segmentUnderPointer(rotationAt(p, 60_000), n)).toBe(w);
        }
      }
    }
  });

  it("starts at zero and only ever rotates forwards", () => {
    const p = { candidateCount: 9, winnerIndex: 4, landingOffset: 0.4, extraTurns: 6, durationMs: 8000 };
    expect(rotationAt(p, 0)).toBe(0);
    let prev = -1;
    for (let t = 0; t <= 8000; t += 100) {
      const rot = rotationAt(p, t);
      expect(rot).toBeGreaterThanOrEqual(prev);
      prev = rot;
    }
    expect(finalRotation(p)).toBeGreaterThan(360 * 6);
  });

  it("chooses valid spin parameters", () => {
    let i = 0;
    const rand = (n: number) => (i++ * 7) % n;
    for (let n = 2; n < 16; n++) {
      const p = chooseSpin(n, rand);
      expect(p.winnerIndex).toBeGreaterThanOrEqual(0);
      expect(p.winnerIndex).toBeLessThan(n);
      expect(p.landingOffset).toBeGreaterThanOrEqual(0.2);
      expect(p.landingOffset).toBeLessThanOrEqual(0.8);
    }
    expect(chooseSpin(1, rand)).toMatchObject({ winnerIndex: 0, candidateCount: 1 });
    expect(() => chooseSpin(0, rand)).toThrow();
  });
});
