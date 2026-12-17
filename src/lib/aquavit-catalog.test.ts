import { describe, expect, it } from "vitest";
import { AQUAVIT_CATALOG, DRINKS, findCatalogEntry, findDrink, pricePerDram } from "./aquavit-catalog";

describe("findCatalogEntry", () => {
  it("links each catalog name to its own entry", () => {
    for (const entry of AQUAVIT_CATALOG) expect(findCatalogEntry(entry.name)?.key).toBe(entry.key);
  });

  it("tolerates the way people actually type names", () => {
    expect(findCatalogEntry("gilde juleaquavit")?.key).toBe("gilde-jule-2026");
    expect(findCatalogEntry("  GULLMUNN lagret JULEAKEVITT ")?.key).toBe("gullmunn-lagret-2026");
    expect(findCatalogEntry("Meir Jul")?.key).toBe("meir-jul");
  });

  it("leaves other aquavits alone", () => {
    expect(findCatalogEntry("Linie Aquavit")).toBeNull();
    expect(findCatalogEntry("Gilde Non Plus Ultra")).toBeNull();
  });
});

describe("findDrink", () => {
  it("links drinks by name, without giving them a bottle fact sheet", () => {
    for (const drink of DRINKS) {
      expect(findDrink(drink.name)?.key).toBe(drink.key);
      expect(findCatalogEntry(drink.name)).toBeNull();
    }
    expect(findDrink("Akevitt Spesial")).toBeNull();
  });
});

describe("catalog data", () => {
  it("has unique keys and scales within 0–12", () => {
    expect(new Set(AQUAVIT_CATALOG.map((e) => e.key)).size).toBe(AQUAVIT_CATALOG.length);
    for (const e of AQUAVIT_CATALOG) {
      for (const v of Object.values(e.scales)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(12);
      }
      expect(e.image).toMatch(/^\/aquavits\/.+\.jpg$/);
    }
  });

  it("prices a 4 cl dram", () => {
    expect(pricePerDram({ priceNok: 689.9, volumeCl: 100 })).toBe(28);
    expect(pricePerDram({ priceNok: 499.9, volumeCl: 50 })).toBe(40);
  });
});
