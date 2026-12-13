import { describe, it, expect, vi } from "vitest";
import { POST } from "../../src/app/api/analyze/route.js";

if (typeof Response === "undefined") {
  global.Response = {
    json: (data, init) => ({
      status: init?.status ?? 200,
      json: async () => data,
    }),
  };
}

function createRequest(body) {
  return {
    json: async () => body,
  };
}

describe("POST /api/analyze API", () => {
  it("returns a complete 13-field analysis for a valid request", async () => {
    const request = createRequest({
      requestText:
        "The client will provide the logo. Launch by 2026-12-08.",
    });

    const response = await POST(request);

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.items).toHaveLength(13);
    expect(data.counts.total).toBe(13);
    expect(data).toHaveProperty("analysisId");
    expect(data).toHaveProperty("briefId");
    expect(data).toHaveProperty("projectBrief");
    expect(data).toHaveProperty("checklist");
    expect(data).toHaveProperty("questions");
    expect(data.processingMode).toBe("rules_only");
    expect(data.usedAI).toBe(false);

    const deadline = data.items.find(
      (item) => item.fieldId === "deadline"
    );

    expect(deadline.label).toBe("confirmed");
    expect(deadline.value).toBe("2026-12-08");
    expect(deadline.evidence.length).toBeGreaterThan(0);
  });

  it("returns 400 for malformed JSON", async () => {
    const request = {
      json: async () => {
        throw new SyntaxError("Invalid JSON");
      },
    };

    const response = await POST(request);

    expect(response.status).toBe(400);

    const data = await response.json();
    expect(data.error).toBe("The request could not be read. Please try again.");
  });

  it("returns 400 for missing requestText", async () => {
    const response = await POST(createRequest({}));

    expect(response.status).toBe(400);

    const data = await response.json();
    expect(data).toEqual({ error: "Please paste a client request before analyzing." });
  });

  it("returns 400 for empty requestText", async () => {
    const response = await POST(
      createRequest({ requestText: "" })
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 for oversized input", async () => {
    const response = await POST(
      createRequest({
        requestText: "a".repeat(3001),
      })
    );

    expect(response.status).toBe(400);
  });

  it("returns 13 fields for vague input", async () => {
    const response = await POST(
      createRequest({
        requestText:
          "Just some random text with no detectable requirements.",
      })
    );

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.items).toHaveLength(13);
    expect(data.counts.total).toBe(13);
  });

  it("uses rules-only fallback when useAI is requested without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await POST(
      createRequest({
        requestText: "The project budget is INR 50000.",
        useAI: true,
      })
    );

    expect(response.status).toBe(200);

    const data = await response.json();

    expect(data.processingMode).toBe("rules_fallback");
    expect(data.usedAI).toBe(false);
    expect(data.aiUsed).toBe(false);
    expect(data.fallbackReason).toBe("missing_key");
    expect(data.warnings.length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});