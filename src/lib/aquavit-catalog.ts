// Built-in fact sheets for this year's aquavits, taken from Vinmonopolet's product
// pages (and the bottle labels) in December 2026. An aquavit in the database is
// linked to an entry by its name (see `findCatalogEntry`), so no extra columns are
// needed: add it with the name below, or any name that contains the match words.

import type { AquavitFacts } from "./types";

export const AQUAVIT_CATALOG: AquavitFacts[] = [
  {
    key: "gullmunn-lagret-2026",
    name: "Gullmunn Lagret Juleakevitt 2026",
    match: ["gullmunn", "jul"],
    image: "/aquavits/gullmunn-lagret-juleakevitt-2026.jpg",
    tagline: "Fatmodnet norsk akevitt, utvalgt av Marthe Bøhn",
    producer: "Oslo Håndverksdestilleri (Gullmunn Spritfabrikk)",
    origin: "Oslo, Norge",
    vintage: "2026",
    style: "Akevitt, brun",
    abv: 38,
    sugar: 5,
    volumeCl: 50,
    priceNok: 499.9,
    color: "Dyp gyllen kobber.",
    smell: "Aroma av fat og krydder.",
    taste: "Sødmefull fataroma, krydder, karve, appelsinskall og stjerneanis.",
    method: "Modnet på bourbon-, rom- og portvinsfat.",
    ingredients: "Destillert potetsprit, karve, irisrot, kamille, pomeranse, lyngblomst",
    foodPairing: [],
    scales: { fullness: 6, cask: 5, spice: 8 },
    productNumber: "20999502",
    url: "https://www.vinmonopolet.no/Land/Norge/Oslo/Gullmunn-Lagret-Juleakevitt-2026/p/20999502",
  },
  {
    key: "gilde-jule-2026",
    name: "Gilde Juleaquavit 2026",
    match: ["gilde", "jul"],
    image: "/aquavits/gilde-juleaquavit-2026.jpg",
    tagline: "Den originale norske juleaquaviten, siden 1988",
    producer: "Arcus",
    origin: "Nittedal, Akershus, Norge",
    vintage: "2026",
    style: "Akevitt, brun",
    abv: 40,
    sugar: 8.5,
    volumeCl: 100,
    priceNok: 689.9,
    color: "Middels dyp gyllengul.",
    smell: "Nyansert og karvepreget aroma med innslag av sitrus, anis, vanilje og fat.",
    taste: "Rund med fokusert preg av karve, anis og vanilje, integrerte sherryfattoner og litt sødme.",
    method: "Blanding av krydderdestillat der 1/3 er lagret minst 1 år, 1/3 minst 2 år og 1/3 etter soleraprinsippet.",
    ingredients: "Vann, nøytral potetsprit, krydderdestillat (karve, fennikel, anis, korianderfrø, paradiskorn), vin (sherry), sukker",
    foodPairing: ["Lam og sau", "Svin"],
    scales: { fullness: 7, cask: 8, spice: 8 },
    productNumber: "165101",
    url: "https://www.vinmonopolet.no/Land/Norge/Akershus/Nittedal/Gilde-Juleaquavit-2026/p/165101",
  },
  {
    key: "meir-jul",
    name: "Meir Jul Aquavit",
    match: ["meir", "jul"],
    image: "/aquavits/meir-jul-aquavit.jpg",
    tagline: "Premium norsk potetsprit, modnet på madeira- og sherryfat",
    producer: "Meir Distillery",
    origin: "Vestby, Akershus, Norge",
    vintage: null,
    style: "Akevitt, brun",
    abv: 40,
    sugar: 5,
    volumeCl: 70,
    priceNok: 529.9,
    color: "Middels dyp gyllengul.",
    smell: "Sval, sammensatt og karvepreget aroma med innslag av appelsin, koriander, anis, fennikel og fat.",
    taste: "God fylde og lengde, fruktig og pepret preg av karve, sitrus, koriander, litt madeira- og sherryfat.",
    method: "Tradisjonell krydderdestillasjon før modning på madeirafat.",
    ingredients: "Potetsprit, destillater av karve, koriander, fennikel og paradiskorn, sukker, boisé, karamellisert sukker",
    foodPairing: [],
    scales: { fullness: 7, cask: 8, spice: 8 },
    productNumber: "12098101",
    url: "https://www.vinmonopolet.no/Land/Norge/Akershus/Vestby/Meir-Jul-Aquavit/p/12098101",
  },
];

function normalize(s: string): string {
  return ` ${s.toLowerCase().replace(/[^a-z0-9æøå]+/g, " ").trim()} `;
}

/** The fact sheet for an aquavit name, when every match word appears in it. */
export function findCatalogEntry(name: string): AquavitFacts | null {
  const n = normalize(name);
  return AQUAVIT_CATALOG.find((e) => e.match.every((m) => n.includes(m))) ?? null;
}

/** Bottle price of one 4 cl dram, in whole kroner. */
export function pricePerDram(f: Pick<AquavitFacts, "priceNok" | "volumeCl">): number {
  return Math.round((f.priceNok / f.volumeCl) * 4);
}
