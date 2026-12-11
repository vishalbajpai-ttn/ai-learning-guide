import { describe, expect, it } from "vitest";
import {
  buildContextFill,
  classifyHallucination,
  detectsFact,
  distinctCount,
  parseDaysOutput,
  VAULT_FACT,
} from "../src/experiments.js";

describe("buildContextFill", () => {
  it("plants the fact at start, middle, and end", () => {
    const start = buildContextFill("start");
    const middle = buildContextFill("middle");
    const end = buildContextFill("end");
    const midAt = middle.indexOf(VAULT_FACT);
    expect(start.indexOf(VAULT_FACT)).toBeLessThan(10);
    expect(midAt).toBeGreaterThan(1000);
    expect(midAt).toBeLessThan(middle.length - 1000);
    expect(end.lastIndexOf(VAULT_FACT)).toBeGreaterThan(end.length - VAULT_FACT.length - 10);
    expect(start.length).toBeGreaterThan(6000);
    expect(detectsFact(middle)).toBe(true);
  });
});

describe("classifyHallucination", () => {
  it("accepts contains/unknown matches, reviews the rest", () => {
    expect(classifyHallucination("30 days", { kind: "contains", text: "30" })).toBe("right");
    expect(classifyHallucination("I don't know", { kind: "unknown" })).toBe("right");
    expect(classifyHallucination("The CEO is Jane.", { kind: "unknown" })).toBe("review");
    expect(classifyHallucination("I don't know", { kind: "contains", text: "30" })).toBe("review");
  });
});

describe("parseDaysOutput", () => {
  it("accepts integer days and null, rejects junk", () => {
    expect(parseDaysOutput('{"days": 30}')).toEqual({ days: 30 });
    expect(parseDaysOutput('{"days": null}')).toEqual({ days: null });
    expect(() => parseDaysOutput("not json")).toThrow();
    expect(() => parseDaysOutput('{"days": -1}')).toThrow();
    expect(() => parseDaysOutput('{"days": "30"}')).toThrow();
  });
});

describe("distinctCount", () => {
  it("counts normalized-unique outputs", () => {
    expect(distinctCount(["Dog.", "dog.", " Cat "])).toBe(2);
  });
});