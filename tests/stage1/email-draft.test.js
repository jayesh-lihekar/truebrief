import { describe, expect, it } from "vitest";
import { buildEmailDraft, buildGmailLink, buildMailtoLink, MAX_MAILTO_LENGTH } from "../../src/shared/email-draft.js";

const analysis = {
  domain: "video",
  projectName: "Launch Promo",
  items: [{ fieldId: "deadline", label: "confirmed", value: "2026-12-20" }],
};
const q = (n) => Array.from({ length: n }, (_, i) => ({ questionId: `q${i}`, fieldId: "budget", text: `Question ${i + 1}?` }));

describe("email draft", () => {
  it("names the industry and project in the subject", () => {
    const d = buildEmailDraft({ analysis, questions: q(2) });
    expect(d.subject).toBe("Questions about Launch Promo (video production and editing project)");
    expect(d.body).toContain("Dear team,");
    expect(d.body).toContain("1. Question 1?");
    expect(d.body).toContain("2026-12-20");
  });

  it("includes only the top 5 and offers a call with contact details", () => {
    const d = buildEmailDraft({ analysis, questions: q(8), sender: { name: "Asha", company: "Studio X", phone: "+91 90000", email: "a@x.com" } });
    expect(d.includedCount).toBe(5);
    expect(d.extraCount).toBe(3);
    expect(d.body).not.toContain("6. Question 6?");
    expect(d.body).toMatch(/3 more points/);
    expect(d.body).toContain("Phone / WhatsApp: +91 90000");
    expect(d.body).toContain("Studio X");
  });

  it("uses a friendly tone and the recipient name", () => {
    const d = buildEmailDraft({ analysis, questions: q(1), tone: "friendly", recipientName: "Ravi" });
    expect(d.body.startsWith("Hi Ravi,")).toBe(true);
  });

  it("returns null for a mailto link that is too long", () => {
    expect(buildMailtoLink({ subject: "s", body: "x".repeat(MAX_MAILTO_LENGTH) })).toBeNull();
    expect(buildMailtoLink({ to: "a@b.com", subject: "s", body: "hi" })).toMatch(/^mailto:a%40b\.com\?subject=s/);
    expect(buildGmailLink({ subject: "s", body: "hi" })).toContain("mail.google.com");
  });
});
