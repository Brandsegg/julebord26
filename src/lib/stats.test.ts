import { describe, expect, it } from "vitest";
import { buildLeaderboard, buildResults, computeAwards, stdDev, type StatRating } from "./stats";

const people = ["Ann", "Bob", "Cat", "Dan"].map((name) => ({ id: name.toLowerCase(), name }));
const aq = ["Linie", "Gilde", "Løiten", "Taffel"].map((name, i) => ({ id: `q${i}`, name }));

function r(attendeeId: string, aquavitId: string, score: number, comment: string | null = null): StatRating {
  return { attendeeId, aquavitId, score, comment };
}

describe("buildLeaderboard", () => {
  it("sorts by average, highest first, and ranks ties equally", () => {
    const ratings = [
      r("ann", "q0", 8), r("bob", "q0", 6), // 7.0 (2)
      r("ann", "q1", 9), r("bob", "q1", 9), r("cat", "q1", 9), // 9.0
      r("ann", "q2", 7), // 7.0 (1)
    ];
    const lb = buildLeaderboard(aq, ratings);
    expect(lb.map((e) => e.name)).toEqual(["Gilde", "Linie", "Løiten", "Taffel"]);
    expect(lb.map((e) => e.rank)).toEqual([1, 2, 2, null]);
    expect(lb.map((e) => e.tied)).toEqual([false, true, true, false]);
    // Within a tie, more ratings first.
    expect(lb[1].count).toBe(2);
    expect(lb[2].count).toBe(1);
    expect(lb[3].average).toBeNull();
    expect(lb[0]).toMatchObject({ min: 9, max: 9, stdDev: 0 });
  });

  it("handles no ratings at all", () => {
    const lb = buildLeaderboard(aq, []);
    expect(lb.every((e) => e.rank === null && e.count === 0)).toBe(true);
    expect(lb.map((e) => e.name)).toEqual(aq.map((a) => a.name));
  });

  it("uses competition ranking after a tie", () => {
    const ratings = [r("ann", "q0", 9), r("ann", "q1", 9), r("ann", "q2", 5)];
    expect(buildLeaderboard(aq, ratings).map((e) => e.rank)).toEqual([1, 1, 3, null]);
  });
});

describe("computeAwards", () => {
  it("returns nothing when there is too little data", () => {
    expect(computeAwards(people, aq, [])).toEqual([]);
    expect(computeAwards(people, aq, [r("ann", "q0", 5), r("bob", "q0", 6)])).toEqual([]);
  });

  it("computes best, worst and controversial aquavits", () => {
    const ratings = [
      r("ann", "q0", 9), r("bob", "q0", 9), r("cat", "q0", 8),
      r("ann", "q1", 2), r("bob", "q1", 3), r("cat", "q1", 2),
      r("ann", "q2", 1), r("bob", "q2", 10), r("cat", "q2", 5),
    ];
    const awards = computeAwards(people, aq, ratings);
    const get = (k: string) => awards.find((a) => a.key === k);
    expect(get("most-popular")?.winners).toEqual(["Linie"]);
    expect(get("worst-rated")?.winners).toEqual(["Gilde"]);
    expect(get("most-controversial")?.winners).toEqual(["Løiten"]);
    expect(get("most-controversial")?.detail).toContain("fra 1 til 10");
  });

  it("lists every tied winner", () => {
    const ratings = [
      r("ann", "q0", 8), r("bob", "q0", 6),
      r("ann", "q1", 7), r("bob", "q1", 7),
      r("ann", "q2", 2), r("bob", "q2", 4),
    ];
    const top = computeAwards(people, aq, ratings).find((a) => a.key === "most-popular");
    expect(top?.winners.sort()).toEqual(["Gilde", "Linie"]);
  });

  it("does not crown best/worst when everything scored the same", () => {
    const ratings = [r("ann", "q0", 5), r("bob", "q0", 5), r("ann", "q1", 5), r("bob", "q1", 5)];
    const keys = computeAwards(people, aq, ratings).map((a) => a.key);
    expect(keys).not.toContain("most-popular");
    expect(keys).not.toContain("worst-rated");
  });

  it("finds the generous rater, harsh critic and disagreeing pair", () => {
    // Ann always +2 above the others, Dan always −3 below.
    const ratings = [
      r("ann", "q0", 9), r("bob", "q0", 7), r("cat", "q0", 7), r("dan", "q0", 4),
      r("ann", "q1", 8), r("bob", "q1", 6), r("cat", "q1", 6), r("dan", "q1", 3),
      r("ann", "q2", 6), r("bob", "q2", 4), r("cat", "q2", 4), r("dan", "q2", 1),
    ];
    const awards = computeAwards(people, aq, ratings);
    const get = (k: string) => awards.find((a) => a.key === k)!;
    expect(get("most-generous").winners).toEqual(["Ann"]);
    expect(get("harshest-critic").winners).toEqual(["Dan"]);
    expect(get("biggest-disagreement").winners).toEqual(["Ann og Dan"]);
    expect(get("biggest-disagreement").value).toBe("5,0 poeng fra hverandre");
    expect(get("taste-twins").winners).toEqual(["Bob og Cat"]);
    expect(get("taste-twins").value).toBe("0,0 poeng fra hverandre");
  });

  it("requires enough raters before naming generous/harsh", () => {
    const ratings = [r("ann", "q0", 9), r("bob", "q0", 2), r("ann", "q1", 9), r("bob", "q1", 2)];
    const keys = computeAwards(people, aq, ratings).map((a) => a.key);
    expect(keys).not.toContain("most-generous");
    expect(keys).not.toContain("harshest-critic");
  });

  it("counts comments for the chatterbox and ignores blank ones", () => {
    const ratings = [
      r("ann", "q0", 5, "lovely"), r("ann", "q1", 5, "dill!"), r("ann", "q2", 5, "   "),
      r("bob", "q0", 5, "ok"),
    ];
    const chat = computeAwards(people, aq, ratings).find((a) => a.key === "chatterbox");
    expect(chat?.winners).toEqual(["Ann"]);
    expect(chat?.value).toBe("2 kommentarer");
  });

  it("ignores ratings that reference unknown attendees or aquavits", () => {
    const res = buildResults(people, aq, [r("ghost", "q0", 10), r("ann", "zzz", 1), r("ann", "q0", 6)]);
    expect(res.overall).toEqual({ ratingCount: 1, raterCount: 1, average: 6 });
  });
});

describe("stdDev", () => {
  it("is the population standard deviation", () => {
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
  });
});
