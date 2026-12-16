import { describe, expect, it } from "vitest";
import { createAdminToken, pinMatches, verifyAdminToken } from "./admin-token";

const SECRET = "test-secret-test-secret";

describe("admin token", () => {
  it("verifies a fresh token", () => {
    const t = createAdminToken(SECRET, "1234");
    expect(verifyAdminToken(t, SECRET, "1234")).toBe(true);
  });

  it("rejects tampered, expired or foreign tokens", () => {
    const now = Date.now();
    const t = createAdminToken(SECRET, "1234", now);
    const [exp, sig] = t.split(".");
    expect(verifyAdminToken(`${Number(exp) + 1}.${sig}`, SECRET, "1234")).toBe(false);
    expect(verifyAdminToken(t, SECRET, "9999")).toBe(false); // PIN changed
    expect(verifyAdminToken(t, "another-secret-entirely", "1234")).toBe(false);
    expect(verifyAdminToken(t, SECRET, "1234", now + 15 * 3600_000)).toBe(false);
    expect(verifyAdminToken("garbage", SECRET, "1234")).toBe(false);
    expect(verifyAdminToken(undefined, SECRET, "1234")).toBe(false);
  });

  it("compares PINs exactly", () => {
    expect(pinMatches("1234", "1234")).toBe(true);
    expect(pinMatches("1235", "1234")).toBe(false);
    expect(pinMatches("123", "1234")).toBe(false);
    expect(pinMatches("12340", "1234")).toBe(false);
  });
});
