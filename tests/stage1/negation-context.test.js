import { describe, it, expect } from "vitest";

import { analyzeRequest } from "../../src/engine/analyze.js";

function itemOf(text, fieldId) {
  return analyzeRequest(text).items.find((item) => item.fieldId === fieldId);
}

describe("negated statements are not requirements", () => {
  it("'No login is needed. We do not want a blog.' confirms no feature", () => {
    expect(itemOf("No login is needed. We do not want a blog.", "features").label)
      .toBe("missing");
  });

  it("'without a blog' does not confirm the blog", () => {
    const item = itemOf("A simple site with login but without a blog.", "features");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("User authentication");
  });

  it("'we don't need hosting' does not confirm hosting", () => {
    expect(itemOf("We don't need hosting.", "technologyAndHosting").label)
      .toBe("missing");
  });

  it("'no later than 30 June 2026' is still a deadline", () => {
    const item = itemOf("Deliver no later than 30 June 2026.", "deadline");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("2026-06-30");
  });

  it("'not more than INR 50000' is still a budget", () => {
    const item = itemOf("Budget is not more than INR 50000.", "budget");
    expect(item.label).toBe("confirmed");
  });

  it("negation in one clause does not hide a value in the next clause", () => {
    const item = itemOf("We do not want WordPress, use Next.js instead.", "technologyAndHosting");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("Next.js");
  });
});

describe("rejected or past technology is not a requirement", () => {
  it("'previous developer used WordPress but we want to move away from it'", () => {
    expect(
      itemOf(
        "Our previous developer used WordPress but we want to move away from it.",
        "technologyAndHosting"
      ).label
    ).toBe("missing");
  });

  it("'migrate from WordPress to Next.js' keeps only Next.js", () => {
    const item = itemOf("Please migrate from WordPress to Next.js.", "technologyAndHosting");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("Next.js");
  });
});

describe("risky single words need context", () => {
  it("'must support mobile phones' is not support and maintenance", () => {
    expect(
      itemOf("The site must support mobile phones and tablets.", "supportAndMaintenance").label
    ).toBe("missing");
  });

  it("'react quickly' is not the React framework", () => {
    expect(
      itemOf("We want to react quickly to customer feedback.", "technologyAndHosting").label
    ).toBe("missing");
  });

  it("'Build it with React' is still React", () => {
    const item = itemOf("Build it with React.", "technologyAndHosting");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("React");
  });

  it("real support phrases still work", () => {
    for (const text of [
      "We need ongoing support.",
      "3 months of support after launch.",
      "Monthly maintenance is required.",
      "We need support after launch.",
    ]) {
      expect(itemOf(text, "supportAndMaintenance").label, text).toBe("confirmed");
    }
  });
});
