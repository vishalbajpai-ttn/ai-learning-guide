import { describe, expect, it } from "vitest";
import { flattenQueryResponse } from "../src/chroma.js";
import { stripTrailingSlash } from "../src/config/env.js";
import { hasModel } from "../src/ollama.js";

describe("hasModel", () => {
  it("matches bare and :latest names", () => {
    expect(hasModel(["llama3.2:latest"], "llama3.2")).toBe(true);
    expect(hasModel(["llama3.2:latest"], "llama3.1")).toBe(false);
    expect(hasModel([], "llama3.2")).toBe(false);
  });
});

describe("flattenQueryResponse", () => {
  it("flattens Chroma nested arrays", () => {
    const hits = flattenQueryResponse({
      ids: [["a", "b"]],
      documents: [["doc a", "doc b"]],
      distances: [[0.1, 0.5]],
    });
    expect(hits).toEqual([
      { id: "a", document: "doc a", distance: 0.1 },
      { id: "b", document: "doc b", distance: 0.5 },
    ]);
  });
});

describe("stripTrailingSlash", () => {
  it("removes one trailing slash, leaves clean URL alone", () => {
    expect(stripTrailingSlash("http://127.0.0.1:8000/")).toBe("http://127.0.0.1:8000");
    expect(stripTrailingSlash("http://127.0.0.1:8000")).toBe("http://127.0.0.1:8000");
  });
});