import { describe, expect, it } from "vitest";
import { pdfSafe, truncateText, wrapText } from "./pdf-text";

const measure = (s: string) => s.length; // 1 unit per character

describe("pdfSafe", () => {
  it("keeps Norwegian letters and drops emoji", () => {
    expect(pdfSafe("Løiten 🎄 Æble – “god”")).toBe("Løiten Æble – “god”");
    expect(pdfSafe("🥃🥃")).toBe("");
    expect(pdfSafe("a\tb\r\nc")).toBe("a b\nc");
  });
});

describe("wrapText", () => {
  it("wraps on word boundaries", () => {
    expect(wrapText("the quick brown fox", 10, measure)).toEqual(["the quick", "brown fox"]);
  });
  it("breaks very long words", () => {
    expect(wrapText("aaaaaaaaaaaa", 5, measure)).toEqual(["aaaaa", "aaaaa", "aa"]);
  });
  it("keeps paragraphs", () => {
    expect(wrapText("a\n\nb", 10, measure)).toEqual(["a", "", "b"]);
  });
});

describe("truncateText", () => {
  it("adds an ellipsis when needed", () => {
    expect(truncateText("short", 10, measure)).toBe("short");
    expect(truncateText("much too long", 6, measure)).toBe("much …");
  });
});
