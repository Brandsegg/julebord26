import { describe, expect, it } from "vitest";
import { isValidDeviceId, nameKey, normalizeName, validateName } from "./names";

describe("names", () => {
  it("normalizes whitespace", () => {
    expect(normalizeName("  Ole \t  Nordmann \n")).toBe("Ole Nordmann");
    expect(normalizeName("Kari Hansen")).toBe("Kari Hansen");
  });

  it("produces case-insensitive keys", () => {
    expect(nameKey(" ØYVIND  Ås ")).toBe(nameKey("øyvind ås"));
    expect(nameKey("Ole")).not.toBe(nameKey("Ola"));
  });

  it("validates names", () => {
    expect(validateName("")).not.toBeNull();
    expect(validateName("🎄🎄")).not.toBeNull();
    expect(validateName("x".repeat(41))).not.toBeNull();
    expect(validateName("Bjørn 2")).toBeNull();
  });

  it("validates device ids", () => {
    expect(isValidDeviceId("0123456789abcdef0123456789abcdef")).toBe(true);
    expect(isValidDeviceId("short")).toBe(false);
    expect(isValidDeviceId("x' or 1=1 --aaaaaaaaaaa")).toBe(false);
    expect(isValidDeviceId(42)).toBe(false);
  });
});
