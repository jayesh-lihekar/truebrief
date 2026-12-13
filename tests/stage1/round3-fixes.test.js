import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";

const item = (text, fieldId) => analyzeRequest(text).items.find((i) => i.fieldId === fieldId);

describe("1. contradictions in one message are Conflicting", () => {
  it("two budgets and two deadlines", () => {
    const text = "Budget is 10000. Actually budget is 25000. Deadline 10 Jan 2027, no wait, 20 Jan 2027.";
    expect(item(text, "budget").label).toBe("conflicting");
    expect(item(text, "deadline").label).toBe("conflicting");
  });
  it("an advance payment is not a second budget", () => {
    expect(item("Website. Total budget INR 50000, advance INR 10000.", "budget")).toMatchObject({ label: "confirmed", value: "INR 50000" });
  });
});

describe("2. period deadlines are Unclear with the phrase quoted", () => {
  it.each([
    ["Website by next Friday.", "next Friday"],
    ["Website, launch by March 2027.", "by March 2027"],
    ["Website done by end of Q1 2027.", "by end of Q1 2027"],
    ["Website, 1 month me chahiye.", "1 month me"],
    ["Website by mid January.", "mid January"],
    ["Website before Diwali.", "before Diwali"],
  ])("%s", (text, quote) => {
    const deadline = item(text, "deadline");
    expect(deadline.label).toBe("unclear");
    expect(deadline.evidence.map((e) => e.quote)).toContain(quote);
  });
  it("an exact date stays Confirmed", () => {
    expect(item("Website, launch by 15 March 2027.", "deadline").label).toBe("confirmed");
  });
});

describe("3. industries are recognised", () => {
  it.each([
    ["We want an Android and iOS fitness app with login.", "mobile_app"],
    ["Need a logo and visiting card for my bakery.", "graphic_design"],
    ["Build a CRM for our sales team with lead tracking.", "software"],
  ])("%s", (text, domain) => {
    expect(analyzeRequest(text).domain).toBe(domain);
  });
});

describe("5. logo design is the work, not a client file", () => {
  it("does not list Logo under content provided", () => {
    const result = analyzeRequest("Need a logo and visiting card for my bakery.");
    expect(result.items.find((i) => i.fieldId === "contentAndAssets").label).toBe("missing");
    expect(result.items.find((i) => i.fieldId === "pagesAndScope").value).toContain("Logo");
  });
});

describe("6-8. features, event details and Node", () => {
  it("finds menu, online ordering and table booking without duplicates", () => {
    const text = "I run a restaurant. We need a website with menu, online ordering and table booking.";
    expect(item(text, "features").value).toBe("Online ordering, Table booking");
    expect(item(text, "pagesAndScope").value).toBe("Menu");
  });
  it("keeps the guest number and the city", () => {
    const text = "Organise a product launch event for 200 guests in Mumbai on 15 January 2027.";
    expect(item(text, "pagesAndScope").value).toBe("200 guests");
    expect(item(text, "technologyAndHosting").value).toBe("Mumbai");
  });
  it("finds Node next to React", () => {
    expect(item("Build a CRM. Use React and Node.", "technologyAndHosting").value).toBe("React, Node.js");
  });
});

describe("follow-up checks", () => {
  it("several project-type words for one project are not a conflict", () => {
    const result = analyzeRequest("Plan my wedding in Jaipur on 12 February 2027 for 350 guests. Decor, catering and photography needed.");
    expect(result.items.find((i) => i.fieldId === "projectType")).toMatchObject({ label: "confirmed", value: "Wedding planning" });
    expect(result.counts.conflicting).toBe(0);
  });
  it("a hamburger menu is not a menu page", () => {
    expect(item("Make a portfolio website with a hamburger menu and contact form.", "pagesAndScope").label).toBe("missing");
  });
  it("a rate per word is not a confirmed budget", () => {
    expect(item("Write 10 blog posts. Rs 2 per word.", "budget").label).toBe("unclear");
  });
  it("a YouTube intro video is a video project", () => {
    expect(analyzeRequest("I need a YouTube channel intro video with my logo animation.").domain).toBe("video");
  });
});
