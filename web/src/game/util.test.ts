import { describe, expect, it } from "vitest";
import { addDays, formatDate, localDateString, normalize, seededRng } from "./util";
import { createDataSource, dataUrl } from "./data";

describe("util", () => {
  it("normalize", () => {
    expect(normalize("Kai'Sa")).toBe("kaisa");
    expect(normalize("Nunu & Willump")).toBe("nunuwillump");
    expect(normalize("  Dr. Mundo ")).toBe("drmundo");
  });
  it("dates", () => {
    expect(formatDate("2026-11-14")).toBe("14 Nov 2026");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
  it("seeded rng is deterministic", () => {
    const a = seededRng("x"), b = seededRng("x");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("data source", () => {
  it("builds relative, base-aware URLs", () => {
    expect(dataUrl("index.json", "./")).toBe("./data/index.json");
    expect(dataUrl("games/1-1.json", "/draftdle")).toBe("/draftdle/data/games/1-1.json");
  });

  it("fetches each game once and treats a missing daily.json as null", async () => {
    const calls: string[] = [];
    const fetcher = async (url: string) => {
      calls.push(url);
      if (url.endsWith("daily.json")) return new Response("", { status: 404 });
      return new Response(JSON.stringify({ id: "1-1", actions: [{ type: "ban", side: "blue", champion: "Vi" }] }));
    };
    const ds = createDataSource(fetcher, "./");
    expect(await ds.daily()).toBeNull();
    await ds.game("1-1");
    await ds.game("1-1");
    expect(calls.filter((c) => c.includes("games/"))).toEqual(["./data/games/1-1.json"]);
  });
});
