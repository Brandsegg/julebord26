// Decorative falling snow. Deterministic (no Math.random) so SSR and client match.

const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 8 + ((i * 5) % 14),
  duration: 11 + ((i * 7) % 13),
  delay: -((i * 13) % 23),
  drift: (i % 2 ? 1 : -1) * (15 + ((i * 3) % 40)),
  glyph: i % 3 === 0 ? "❄" : i % 3 === 1 ? "•" : "✦",
}));

export function Snow() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: `${f.left}vw`,
              fontSize: `${f.size}px`,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        >
          {f.glyph}
        </span>
      ))}
    </div>
  );
}
