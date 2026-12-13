import { describe, it, expect } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";

const pages = (text) => analyzeRequest(text).items.find((i) => i.fieldId === "pagesAndScope");

describe("fix 3: any named page in a list", () => {
  it("finds Home, Menu and Contact with exact quotes", () => {
    const text = "I need a Home page, a Menu page and a Contact page with a contact form.";
    const item = pages(text);
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe("Home page, Menu page, Contact page");
    const quotes = item.evidence.map((e) => text.slice(e.start, e.end));
    expect(quotes).toEqual(["Home page", "Menu page", "Contact page"]);
    expect(item.evidence.map((e) => e.quote)).toEqual(quotes);
  });

  it("does not treat describing words as page names", () => {
    expect(pages("This page should look clean. One page is enough for now.").value ?? "").not.toMatch(/This page|One page/);
  });
});
