import type { CSSProperties } from "react";
import { pricePerDram } from "@/lib/aquavit-catalog";
import { dec } from "@/lib/format";
import type { AquavitDTO, AquavitFacts, DrinkInfo } from "@/lib/types";

const kr = (n: number) => `${dec(n, 2)} kr`;
const num = (n: number) => (Number.isInteger(n) ? String(n) : dec(n));

/** Key figures, in presentation order. */
export function factStats(f: AquavitFacts): { label: string; short: string; value: string }[] {
  return [
    { label: "Alkohol", short: "Alkohol", value: `${num(f.abv)} %` },
    { label: "Sukker", short: "Sukker", value: `${num(f.sugar)} g/l` },
    { label: "Flaske", short: "Flaske", value: `${f.volumeCl} cl` },
    { label: "Pris", short: "Pris", value: kr(f.priceNok) },
    { label: "Per dram (4 cl)", short: "Per 4 cl", value: `ca. ${pricePerDram(f)} kr` },
  ];
}

const SCALES: { key: keyof AquavitFacts["scales"]; label: string }[] = [
  { key: "fullness", label: "Fylde" },
  { key: "cask", label: "Fat" },
  { key: "spice", label: "Krydder/urt" },
];

/**
 * Bottle photo on a cream card. Product shots have white backgrounds, so with
 * `blend` the white melts into the card instead of showing as a box.
 */
export function BottleCard({ src, blend, className = "", imgClassName = "" }: { src: string; blend: boolean; className?: string; imgClassName?: string }) {
  return (
    <div className={`bg-cream p-[2%] ${className}`}>
      <img src={src} alt="" className={`h-full w-full object-contain ${blend ? "mix-blend-multiply" : ""} ${imgClassName}`} />
    </div>
  );
}

/** Vinmonopolet's 12-step characteristic as a row of pips. */
function Scale({ label, value, big }: { label: string; value: number; big?: boolean }) {
  return (
    <div className={`grid items-center ${big ? "grid-cols-[12vw_1fr_3vw] gap-[1vw]" : "grid-cols-[6.5rem_1fr_2rem] gap-2"}`}>
      <span className={`font-display uppercase ${big ? "text-[2vh]" : "text-xs"} text-cream/70`}>{label}</span>
      <span className={`grid grid-cols-12 ${big ? "h-[1.8vh] gap-[0.3vw]" : "h-2.5 gap-0.5"}`} aria-label={`${label}: ${value} av 12`}>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className={i < value ? "bg-gold" : "bg-ash"} />
        ))}
      </span>
      <span className={`text-right font-display tabular-nums ${big ? "text-[2vh]" : "text-xs"} text-cream/60`}>{value}/12</span>
    </div>
  );
}

/** Staggered "slide build" for the TV presentation. */
const step = (i: number): CSSProperties => ({ animationDelay: `${300 + i * 260}ms` });

/** Full-screen fact sheet shown on the TV when a round opens. */
export function AquavitPresentation({
  aquavit,
  facts,
  total,
  votes,
  voters,
}: {
  aquavit: AquavitDTO;
  facts: AquavitFacts;
  total: number;
  votes: number;
  voters: number;
}) {
  const meta = [facts.producer, facts.origin, facts.vintage ? `Årgang ${facts.vintage}` : null].filter(Boolean).join(" · ");
  return (
    <div className="grid h-full grid-cols-[auto_1fr] gap-[3.5vw] px-[4vw] pb-[3vh]">
      <div className="flex items-center">
        <BottleCard
          src={aquavit.imageUrl ?? facts.image}
          blend={!aquavit.imageUrl || aquavit.imageUrl === facts.image}
          className="h-[80vh] w-[min(24vw,34vh)] -rotate-2 animate-pop-in shadow-[1vh_1vh_0_0_var(--color-wine)]"
        />
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-[2vh]">
        <div className="flex items-center justify-between gap-[2vw]">
          <span className="inline-block -rotate-2 bg-holly px-[1vw] py-[0.4vh] font-display text-[2.2vh] uppercase tracking-widest text-cream">
            Akevitt {aquavit.position} av {total} · smakes nå
          </span>
          <span className="font-display text-[2.4vh] uppercase text-cream/70 tabular-nums">
            {votes} / {voters} har stemt
          </span>
        </div>

        <div className="animate-rise" style={step(0)}>
          <h1 className="font-display text-[8vh] uppercase leading-[0.9] wrap-break-word">{aquavit.name}</h1>
          <p className="mt-[1vh] text-[2.8vh] text-gold italic">{facts.tagline}</p>
          <p className="mt-[0.5vh] text-[2.2vh] text-cream/70">{meta}</p>
        </div>

        <div className="grid grid-cols-5 gap-[0.8vw] animate-rise" style={step(1)}>
          {factStats(facts).map((s) => (
            <div key={s.label} className="bg-coal px-[1vw] py-[1.2vh]">
              <p className="font-display text-[1.6vh] uppercase tracking-wider text-cream/55">{s.label}</p>
              <p className="whitespace-nowrap font-display text-[3.4vh] leading-tight text-gold tabular-nums">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-[1.2vw] animate-rise" style={step(2)}>
          {[
            { label: "Farge", text: facts.color },
            { label: "Lukt", text: facts.smell },
            { label: "Smak", text: facts.taste },
          ].map((n) => (
            <div key={n.label} className="border-l-4 border-wine pl-[1vw]">
              <p className="font-display text-[1.9vh] uppercase tracking-wider text-candy">{n.label}</p>
              <p className="mt-[0.4vh] text-[2.3vh] leading-snug text-cream/90">{n.text}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_1.3fr] gap-[2vw] animate-rise" style={step(3)}>
          <div className="flex flex-col justify-center gap-[1.2vh] bg-coal p-[1.6vh]">
            {SCALES.map((s) => (
              <Scale key={s.key} label={s.label} value={facts.scales[s.key]} big />
            ))}
          </div>
          <dl className="grid content-center gap-[1vh] text-[2vh]">
            <div>
              <dt className="inline font-display uppercase text-cream/55">Lagring: </dt>
              <dd className="inline text-cream/90">{facts.method}</dd>
            </div>
            <div>
              <dt className="inline font-display uppercase text-cream/55">Råstoff: </dt>
              <dd className="inline text-cream/90">{facts.ingredients}</dd>
            </div>
            {facts.foodPairing.length ? (
              <div>
                <dt className="inline font-display uppercase text-cream/55">Passer til: </dt>
                <dd className="inline text-cream/90">{facts.foodPairing.join(", ")}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        {aquavit.description ? (
          <p className="text-[2.2vh] text-cream/75 animate-rise" style={step(4)}>
            {aquavit.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Full-screen slide for a home-made drink. */
export function DrinkPresentation({ aquavit, drink, total, votes, voters }: { aquavit: AquavitDTO; drink: DrinkInfo; total: number; votes: number; voters: number }) {
  const [main, second] = drink.images;
  return (
    <div className="grid h-full grid-cols-[auto_1fr] gap-[5vw] px-[5vw] pb-[4vh]">
      <div className="relative my-auto h-[72vh] w-[46vh]">
        {main ? <img src={main} alt="" className="absolute top-0 left-0 h-[46vh] w-[46vh] -rotate-2 animate-pop-in object-cover shadow-[1vh_1vh_0_0_var(--color-wine)]" /> : null}
        {second ? (
          <img
            src={second}
            alt=""
            className="absolute right-[-3vh] bottom-0 h-[30vh] w-[30vh] rotate-3 animate-pop-in object-cover shadow-[1vh_1vh_0_0_var(--color-holly)]"
            style={step(2)}
          />
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-[3.5vh]">
        <div className="flex items-center justify-between gap-[2vw]">
          <span className="inline-block -rotate-2 bg-holly px-[1vw] py-[0.4vh] font-display text-[2.2vh] uppercase tracking-widest text-cream">
            {aquavit.position} av {total} · smakes nå
          </span>
          <span className="font-display text-[2.4vh] uppercase text-cream/70 tabular-nums">
            {votes} / {voters} har stemt
          </span>
        </div>

        <div className="animate-rise" style={step(0)}>
          <p className="font-display text-[2.6vh] uppercase tracking-widest text-candy">Kveldens drink</p>
          <h1 className="mt-[1vh] font-display text-[10vh] uppercase leading-[0.9] text-gold wrap-break-word">{aquavit.name}</h1>
        </div>

        {drink.story ? (
          <p className="max-w-[48vw] text-[3.4vh] leading-snug text-cream/90 animate-rise" style={step(1)}>
            {drink.story}
          </p>
        ) : null}

        {drink.ingredients.length ? (
          <div className="flex flex-wrap gap-[0.6vw] animate-rise" style={step(2)}>
            {drink.ingredients.map((x) => (
              <span key={x} className="bg-coal px-[0.9vw] py-[0.6vh] text-[2.2vh]">
                {x}
              </span>
            ))}
          </div>
        ) : null}

        {drink.quote ? (
          <blockquote className="max-w-[48vw] -rotate-1 border-l-[1vh] border-candy bg-coal p-[2.5vh] animate-rise" style={step(3)}>
            <p className="font-display text-[4vh] uppercase leading-tight">«{drink.quote}»</p>
          </blockquote>
        ) : null}
      </div>
    </div>
  );
}

/** The drink's info on the voting phone. */
export function DrinkInfoPhone({ drink }: { drink: DrinkInfo }) {
  return (
    <div className="mt-3 flex flex-col gap-3">
      {drink.images.length ? (
        <div className="grid grid-cols-2 gap-2">
          {drink.images.map((src) => (
            <img key={src} src={src} alt="" className="aspect-square w-full object-cover" loading="lazy" />
          ))}
        </div>
      ) : null}
      {drink.story ? <p className="text-cream/90">{drink.story}</p> : null}
      {drink.ingredients.length ? (
        <p className="text-sm text-cream/70">
          <span className="font-display uppercase text-candy">Inni: </span>
          {drink.ingredients.join(", ")}
        </p>
      ) : null}
      {drink.quote ? <p className="border-l-4 border-candy bg-night/40 p-3 font-display uppercase leading-tight">«{drink.quote}»</p> : null}
    </div>
  );
}

/** Compact facts under the name in the TV's live voting view. */
export function AquavitFactsCompact({ facts }: { facts: AquavitFacts }) {
  return (
    <div className="flex min-w-0 flex-col gap-[1.2vh]">
      <p className="text-[2.4vh] text-gold italic">{facts.tagline}</p>
      <div className="flex flex-wrap gap-[0.5vw]">
        {factStats(facts)
          .filter((s) => s.label !== "Sukker")
          .map((s) => (
            <span key={s.label} className="bg-coal px-[0.7vw] py-[0.4vh] text-[2vh]">
              <span className="text-cream/55">{s.label}</span> <strong className="font-display text-gold">{s.value}</strong>
            </span>
          ))}
      </div>
      <p className="text-[2.3vh] text-cream/85">
        <span className="font-display uppercase text-candy">Smak: </span>
        {facts.taste}
      </p>
      <p className="text-[1.9vh] text-cream/60">
        {facts.producer} · {facts.origin}
      </p>
    </div>
  );
}

/** Fact sheet on the voting phone: bottle and key figures up front, the rest folded away. */
export function AquavitFactsPhone({ aquavit, facts }: { aquavit: AquavitDTO; facts: AquavitFacts }) {
  const stats = factStats(facts);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <BottleCard src={aquavit.imageUrl ?? facts.image} blend={aquavit.imageUrl === facts.image} className="min-h-44 -rotate-2" />
        <dl className="grid grid-cols-2 content-start gap-1.5">
        {stats.map((s) => (
          <div key={s.label} className="bg-night/50 px-2.5 py-1.5">
            <dt className="text-[0.65rem] uppercase tracking-wider text-cream/55">{s.short}</dt>
            <dd className="whitespace-nowrap font-display text-base leading-tight text-gold">{s.value}</dd>
          </div>
        ))}
        <div className="bg-night/50 px-2.5 py-1.5">
          <dt className="text-[0.65rem] uppercase tracking-wider text-cream/55">Fra</dt>
          <dd className="text-sm leading-tight">{facts.origin.replace(/, Norge$/, "")}</dd>
        </div>
        </dl>
      </div>
      <p className="text-cream/90">
        <span className="font-display text-sm uppercase text-candy">Smak </span>
        {facts.taste}
      </p>
      <details className="group bg-night/40 px-3 py-2">
        <summary className="cursor-pointer list-none font-display text-sm uppercase tracking-wider text-gold">
          <span className="inline-block transition-transform group-open:rotate-90">▸</span> Mer om akevitten
        </summary>
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <p>
            <span className="font-display uppercase text-cream/55">Produsent </span>
            {facts.producer}
            {facts.vintage ? ` · årgang ${facts.vintage}` : ""}
          </p>
          <p>
            <span className="font-display uppercase text-cream/55">Lukt </span>
            {facts.smell}
          </p>
          <p>
            <span className="font-display uppercase text-cream/55">Farge </span>
            {facts.color}
          </p>
          <div className="flex flex-col gap-1.5">
            {SCALES.map((s) => (
              <Scale key={s.key} label={s.label} value={facts.scales[s.key]} />
            ))}
          </div>
          <p>
            <span className="font-display uppercase text-cream/55">Lagring </span>
            {facts.method}
          </p>
          <p>
            <span className="font-display uppercase text-cream/55">Råstoff </span>
            {facts.ingredients}
          </p>
          {facts.foodPairing.length ? (
            <p>
              <span className="font-display uppercase text-cream/55">Passer til </span>
              {facts.foodPairing.join(", ")}
            </p>
          ) : null}
          <a href={facts.url} target="_blank" rel="noreferrer" className="text-gold underline underline-offset-2">
            Se den på Vinmonopolet (varenr. {facts.productNumber}) ↗
          </a>
        </div>
      </details>
    </div>
  );
}
