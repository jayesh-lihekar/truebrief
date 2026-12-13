import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../src/engine/analyze.js";

describe("smoke", () => {
  it("analyze pipeline returns 13 items for a simple request", () => {
    const result = analyzeRequest("We need a website for our business.");

    expect(result.items).toHaveLength(13);
    expect(result.counts.total).toBe(13);
  });
});
