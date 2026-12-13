import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../../src/engine/analyze.js";
import { detectProjectIdentity } from "../../src/engine/identity.js";

const field = (text, id) => analyzeRequest(text).items.find((item) => item.fieldId === id);

describe("B1/B2 page lists", () => {
  it.each([
    ["Build a website with Home, About and Contact pages.", "Home page, About page, Contact page"],
    ["Build a website with Home, Classes, About and Contact pages.", "Home page, Classes page, About page, Contact page"],
    ["Make Home and Gallery pages.", "Home page, Gallery page"],
    ["Pages: Home, Classes, Contact.", "Home page, Classes page, Contact page"],
  ])("confirms %j", (text, value) => {
    const item = field(text, "pagesAndScope");
    expect(item.label).toBe("confirmed");
    expect(item.value).toBe(value);
  });

  it("does not invent pages from vague wording", () => {
    expect(field("I want the main pages and some extra pages.", "pagesAndScope").label).not.toBe("confirmed");
    expect(field("The site should have about 5 pages.", "pagesAndScope").label).toBe("unclear");
  });

  it("ignores an unknown word list with no real page name", () => {
    expect(field("We sell apples, pears and plums pages.", "pagesAndScope").label).toBe("missing");
  });
});

describe("B3 duplicate values", () => {
  it("does not repeat Logo next to Client provides logo", () => {
    const item = field("We will provide the logo and photos for the website.", "contentAndAssets");
    expect(item.value).toBe("Client provides logo, Client provides images");
  });

  it("does not repeat Logo next to Client sends logo", () => {
    const item = field("We will send the logo for the website.", "contentAndAssets");
    expect(item.value.split(", ")).not.toContain("Logo");
    expect(item.value).toContain("Client sends logo");
  });
});

describe("B4 project and client name", () => {
  it.each([
    ["Hi, I'm Priya from Sunrise Yoga Studio. Build a website.", "Sunrise Yoga Studio", "Priya"],
    ["Design a logo for my bakery Sweet Crumbs. Warm colours.", "Sweet Crumbs", null],
    ["I need a developer for an app called FitTrack.", "FitTrack", null],
    ["Build me a website. Budget INR 50000.\n\nThanks,\nRahul Mehta", null, "Rahul Mehta"],
    ["I need my wedding footage edited by 10 January 2027.", null, null],
  ])("reads %j", (text, projectName, clientName) => {
    expect(detectProjectIdentity([{ text }])).toEqual({ projectName, clientName });
    const result = analyzeRequest(text);
    expect(result.projectName).toBe(projectName);
    expect(result.clientName).toBe(clientName);
  });
});
