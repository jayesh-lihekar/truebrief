/**
 * Builds a plain-text email draft that asks the recipient the open questions
 * of a brief. Nothing is sent: the user copies the draft or opens it in their
 * own email app and sends it themselves.
 */
import { getDomain, getFieldLabel } from "../engine/data/domains.js";

export const MAX_EMAIL_QUESTIONS = 5;
// Some email apps cut mailto links that are much longer than this.
export const MAX_MAILTO_LENGTH = 1800;

const TONES = Object.freeze({
  formal: {
    greetingNamed: (name) => `Dear ${name},`,
    greetingTeam: "Dear team,",
    opening: (topic) =>
      `Thank you for sharing the details of your ${topic}. To prepare an accurate plan, quote and timeline, we would appreciate your answers to a few questions.`,
    confirmedIntro: "So far we have noted:",
    questionsIntro: "Could you please clarify the following:",
    callOffer: (extra) =>
      `There are ${extra} more point${extra === 1 ? "" : "s"} we would like to clarify. If it is easier, we would be happy to discuss everything on a short call. Please let us know a convenient time, or contact us directly using the details below.`,
    closing: "Thank you for your time. We look forward to your reply.",
    signOff: "Kind regards,",
  },
  friendly: {
    greetingNamed: (name) => `Hi ${name},`,
    greetingTeam: "Hello team,",
    opening: (topic) =>
      `Thanks for sharing the details of your ${topic}! Before we start, we have a few quick questions so we get everything right.`,
    confirmedIntro: "Here is what we have so far:",
    questionsIntro: "Could you help us with these:",
    callOffer: (extra) =>
      `We also have ${extra} more small question${extra === 1 ? "" : "s"}. A quick call might be easier — just tell us a time that suits you, or reach us using the details below.`,
    closing: "Thanks a lot, and looking forward to hearing from you!",
    signOff: "Best regards,",
  },
});

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function projectTopic(analysis) {
  const domain = getDomain(analysis?.domain ?? "general");
  if (!domain || domain.id === "general") return "project";
  return `${domain.label.toLowerCase()} project`;
}

function confirmedSummary(analysis, domainId) {
  return (analysis?.items || [])
    .filter((item) => item.label === "confirmed" && clean(item.value))
    .slice(0, 3)
    .map((item) => `- ${getFieldLabel(item.fieldId, domainId)}: ${clean(item.value)}`);
}

function contactLines(sender) {
  const lines = [];
  if (clean(sender?.phone)) lines.push(`Phone / WhatsApp: ${clean(sender.phone)}`);
  if (clean(sender?.email)) lines.push(`Email: ${clean(sender.email)}`);
  return lines;
}

/**
 * @param {object} options
 * @param {object} options.analysis   the current brief analysis
 * @param {Array}  options.questions  open questions ({ text, fieldId })
 * @param {object} [options.sender]   { name, company, phone, email }
 * @param {string} [options.recipientName]
 * @param {"formal"|"friendly"} [options.tone]
 * @returns {{ subject: string, body: string, includedCount: number, extraCount: number }}
 */
export function buildEmailDraft({
  analysis,
  questions = [],
  sender = {},
  recipientName = "",
  tone = "formal",
} = {}) {
  const words = TONES[tone] ?? TONES.formal;
  const domainId = analysis?.domain ?? "general";
  const topic = projectTopic(analysis);
  const projectName = clean(analysis?.projectName);

  const subject = projectName
    ? `Questions about ${projectName} (${topic})`
    : `A few questions about your ${topic}`;

  const included = questions.slice(0, MAX_EMAIL_QUESTIONS);
  const extraCount = Math.max(0, questions.length - included.length);
  const name = clean(recipientName);

  const parts = [name ? words.greetingNamed(name) : words.greetingTeam, "", words.opening(topic)];

  const summary = confirmedSummary(analysis, domainId);
  if (summary.length) {
    parts.push("", words.confirmedIntro, ...summary);
  }

  if (included.length) {
    parts.push(
      "",
      words.questionsIntro,
      ...included.map((question, index) => `${index + 1}. ${clean(question.text)}`)
    );
  }

  const contacts = contactLines(sender);
  if (extraCount > 0) {
    parts.push("", words.callOffer(extraCount));
  }

  parts.push("", words.closing, "", words.signOff);
  if (clean(sender?.name)) parts.push(clean(sender.name));
  if (clean(sender?.company)) parts.push(clean(sender.company));
  parts.push(...contacts);

  return {
    subject,
    body: parts.join("\n"),
    includedCount: included.length,
    extraCount,
  };
}

/** mailto: link, or null when it would be too long for email apps. */
export function buildMailtoLink({ to = "", subject, body }) {
  const link = `mailto:${encodeURIComponent(clean(to))}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
  return link.length > MAX_MAILTO_LENGTH ? null : link;
}

export function buildGmailLink({ to = "", subject, body }) {
  const params = new URLSearchParams({ view: "cm", fs: "1", to: clean(to), su: subject, body });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
