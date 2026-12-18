// Built-in fact sheets for this year's aquavits, taken from Vinmonopolet's product
// pages (and the bottle labels) in December 2026. An aquavit in the database is
// linked to an entry by its name (see `findCatalogEntry`), so no extra columns are
// needed: add it with the name below, or any name that contains the match words.

import type { AquavitFacts, DrinkInfo } from "./types";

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
    origin: "Norge",
    vintage: "2026",
    style: "Akevitt, brun",
    abv: 40,
    sugar: 8.5,
    volumeCl: 70,
    priceNok: 489.9,
    color: "Middels dyp gyllengul.",
    smell: "Nyansert og karvepreget aroma med innslag av sitrus, anis, vanilje og fat.",
    taste: "Rund med fokusert preg av karve, anis og vanilje, integrerte sherryfattoner og litt sødme.",
    method: "Krydderdestillat/-uttrekk tilsettes potetsprit før lagring. 2,5 år på fat.",
    ingredients: "Poteter, krydder",
    foodPairing: ["Lam og sau", "Svin"],
    scales: { fullness: 7, cask: 8, spice: 8 },
    productNumber: "1230201",
    url: "https://www.vinmonopolet.no/Land/Norge/Gilde-Juleaquavit-2026/p/1230201",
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
  {
    key: "arvesolvet-jule-2026",
    name: "Arvesølvet Juleaquavit 2026",
    match: ["arvesølvet"],
    image: "/aquavits/arvesolvet-juleaquavit-2026.jpg",
    tagline: "Fatlagret norsk potetsprit, krydder og vekster",
    producer: "Det Norske Brenneri",
    origin: "Grimstad, Agder, Norge",
    vintage: "2026",
    style: "Akevitt, brun",
    abv: 40,
    sugar: 14,
    volumeCl: 70,
    priceNok: 534.7,
    color: "Dyp gyllen.",
    smell: "Fruktig, tørkede røde bær, mild karve. Søt lakris, sherry, mandel. Kanel og nøtter.",
    taste: "Karve, anis og kanel. Røde bær, mandel og terte. Søt lakris. Fyldig.",
    method: "Lagret i over tre år på søt- og hetvinsfat.",
    ingredients: "Fatlagret norsk potetsprit, krydder og vekster",
    foodPairing: [],
    scales: { fullness: 8, cask: 8, spice: 6 },
    productNumber: "20880001",
    url: "https://www.vinmonopolet.no/Land/Norge/Agder/Grimstad/Arves%C3%B8lvet-Juleaquavit-2026/p/20880001",
  },
  {
    key: "akevitt-spesial",
    name: "Akevitt Spesial",
    match: ["akevitt", "spesial"],
    image: "/aquavits/akevitt-spesial.jpg",
    tagline: "Ung og lett eiket akevitt fra Norge",
    producer: "Arcus",
    origin: "Nittedal, Akershus, Norge",
    vintage: null,
    style: "Akevitt, brun",
    abv: 40,
    sugar: 4,
    volumeCl: 50,
    priceNok: 279.9,
    color: "Lys strågul.",
    smell: "Aroma med litt dempet og ungdommelig preg av sitrus og karve, hint av blomst og urter.",
    taste: "Ung og lett eiket akevitt med mildt preg av sitrus, karve, litt anis og sødme. Middels fylde.",
    method: "Tradisjonell produksjonsprosess med bl.a. blanding av norsk potetsprit.",
    ingredients: "Potetbrennevin, krydder, sukker",
    foodPairing: [],
    scales: { fullness: 5, cask: 3, spice: 4 },
    productNumber: "13059602",
    url: "https://www.vinmonopolet.no/Land/Norge/Akershus/Nittedal/Akevitt-Spesial/p/13059602",
  },
];

/** Home-made drinks in the tasting. They get a slide of their own instead of a fact sheet. */
export const DRINKS: DrinkInfo[] = [
  {
    key: "aepler-og-akevitt",
    name: "Æpler og akevitt",
    match: ["æpler", "akevitt"],
    tagline: "",
    ingredients: ["Gammel Opland", "Uklar eplejuice", "Hjemmelaget honningsirup", "Sitron", "Kanel", "Epler", "Kullsyrevann", "Is"],
    story:
      "En hel liter Gammel Opland, rørt sammen med uklar eplejuice, hjemmelaget honningsirup, sitron og kanel. Epler oppi, kullsyre på toppen, servert på is.",
    quote: "Den er ikke vond, men den er ikke sånn veldig god heller",
    images: ["/drinks/gammel-opland.jpg", "/drinks/epler.jpg"],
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

/** The slide for an aquavit name that is actually one of the home-made drinks. */
export function findDrink(name: string): DrinkInfo | null {
  const n = normalize(name);
  return DRINKS.find((d) => d.match.every((m) => n.includes(m))) ?? null;
}

/** Bottle price of one 4 cl dram, in whole kroner. */
export function pricePerDram(f: Pick<AquavitFacts, "priceNok" | "volumeCl">): number {
  return Math.round((f.priceNok / f.volumeCl) * 4);
}
