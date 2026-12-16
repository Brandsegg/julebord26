// One-shot confetti burst. Re-mount (change `burstKey`) to fire again.

const COLORS = ["#f2c14e", "#9e1c38", "#1f8a57", "#f7eedd", "#ff4f6d", "#a9e2ee"];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function Confetti({ burstKey, count = 90 }: { burstKey: string; count?: number }) {
  const rand = mulberry32(hash(burstKey));
  const pieces = Array.from({ length: count }, () => ({
    left: rand() * 100,
    delay: rand() * 0.9,
    duration: 2.2 + rand() * 1.8,
    drift: (rand() - 0.5) * 240,
    spin: 360 + rand() * 900,
    color: COLORS[Math.floor(rand() * COLORS.length)],
    w: 6 + rand() * 8,
    h: 10 + rand() * 10,
  }));
  return (
    <div key={burstKey} aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}vw`,
              width: p.w,
              height: p.h,
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
