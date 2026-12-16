"use client";

import { segmentAngle } from "@/lib/wheel";

const FILLS = ["#9e1c38", "#0f3b2b", "#f2c14e", "#5c0d20", "#1f8a57", "#d9902b"];
const TEXT_ON: Record<string, string> = { "#f2c14e": "#0d090b", "#d9902b": "#0d090b" };

function fillFor(i: number, n: number): string {
  // 6-colour cycle; make sure the last segment never matches the first.
  let idx = i % FILLS.length;
  if (n > 1 && i === n - 1 && idx === 0) idx = 2;
  return FILLS[idx];
}

function point(angleDeg: number, r: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
}

/**
 * The roulette wheel. `rotation` (degrees, clockwise) is driven by the caller.
 * The pointer sits at 12 o'clock.
 */
export function Wheel({
  names,
  rotation,
  highlight = null,
  className = "",
}: {
  names: string[];
  rotation: number;
  highlight?: number | null;
  className?: string;
}) {
  const n = names.length;
  const R = 100;
  const seg = segmentAngle(n);
  const fontSize = n <= 4 ? 10 : n <= 8 ? 8.5 : n <= 12 ? 7 : n <= 18 ? 5.8 : 4.5;
  const maxChars = n <= 8 ? 14 : 12;

  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="-110 -114 220 228" className="h-full w-full overflow-visible" role="img" aria-label="Roulette wheel">
        {/* outer ring with "bulbs" */}
        <circle r={R + 7} fill="#0d090b" stroke="#f2c14e" strokeWidth={3} />
        {Array.from({ length: 24 }, (_, i) => {
          const p = point(i * 15, R + 3.5);
          return <circle key={i} cx={p.x} cy={p.y} r={1.6} fill={i % 2 ? "#f7eedd" : "#ff4f6d"} />;
        })}

        <g transform={`rotate(${rotation})`}>
          {n === 0 ? (
            <circle r={R} fill="#2a1f23" />
          ) : n === 1 ? (
            <circle r={R} fill={fillFor(0, 1)} />
          ) : (
            names.map((_, i) => {
              const a0 = point(i * seg, R);
              const a1 = point((i + 1) * seg, R);
              const large = seg > 180 ? 1 : 0;
              return (
                <path
                  key={i}
                  d={`M0 0 L${a0.x} ${a0.y} A${R} ${R} 0 ${large} 1 ${a1.x} ${a1.y} Z`}
                  fill={fillFor(i, n)}
                  stroke="#0d090b"
                  strokeWidth={0.8}
                  opacity={highlight === null || highlight === i ? 1 : 0.45}
                />
              );
            })
          )}
          {names.map((name, i) => {
            const mid = n === 1 ? 0 : (i + 0.5) * seg;
            const label = name.length > maxChars ? `${name.slice(0, maxChars - 1)}…` : name;
            return (
              <text
                key={i}
                transform={`rotate(${mid - 90}) translate(${R * 0.9} 0)`}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={fontSize}
                fontFamily="var(--font-display)"
                fill={TEXT_ON[fillFor(i, n)] ?? "#f7eedd"}
                opacity={highlight === null || highlight === i ? 1 : 0.6}
              >
                {label}
              </text>
            );
          })}
          {/* hub */}
          <circle r={14} fill="#0d090b" stroke="#f2c14e" strokeWidth={2.5} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={13}>
            🎁
          </text>
        </g>

        {/* pointer */}
        <path d="M0 -96 L-9 -114 L9 -114 Z" fill="#f2c14e" stroke="#0d090b" strokeWidth={1.5} />
      </svg>
      {n === 0 ? (
        <div className="absolute inset-0 flex items-center justify-center p-[22%] text-center font-display text-lg uppercase text-cream/70">
          Nobody on the wheel yet
        </div>
      ) : null}
    </div>
  );
}
