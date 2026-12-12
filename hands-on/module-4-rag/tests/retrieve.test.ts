import { describe, expect, it, vi } from "vitest";
import { denseRetrieve, whereForTenant } from "../src/rag/retrieve.js";

describe("tenant filter (D10)", () => {
  it("builds a where clause on the stored metadata key", () => {
    expect(whereForTenant("acme")).toEqual({ tenantId: "acme" });
    expect(whereForTenant(undefined)).toBeUndefined();
  });

  it("passes the tenant filter to the query function", async () => {
    const queryFn = vi.fn(async () => [
      { id: "a:0", document: "Acme refund window is 42 days.", metadata: { tenantId: "acme" }, distance: 0.1 },
    ]);
    const hits = await denseRetrieve("refund window?", {
      tenantId: "acme",
      embedFn: async () => [[0.1, 0.2]],
      queryFn,
      collectionName: "corpus_test_int",
    });
    expect(queryFn).toHaveBeenCalledWith(expect.any(String), [0.1, 0.2], 8, { tenantId: "acme" });
    expect(hits[0]!.metadata.tenantId).toBe("acme");
  });
});
