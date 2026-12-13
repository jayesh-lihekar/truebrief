// One universal report layout for every export format.
//
// buildReportBlocks(model) turns the export model into an ordered list of
// simple blocks. Markdown, Word and PDF only draw these blocks, so all three
// formats always have the same structure. Sections with nothing to show are
// left out, so the report adapts to the project instead of printing empty
// headings.
//
// Block types:
//   { type: "title", text }
//   { type: "subtitle", text }
//   { type: "heading", text }
//   { type: "paragraph", text }
//   { type: "table", columns: [..], rows: [[..]], widths: [fractions] }
//   { type: "bullets", items: [text] }
//   { type: "numbered", items: [text] }
//   { type: "checklist", items: [{ text, checked }] }
//   { type: "note", text }

const STATUS_TEXT = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  conflicting: "Conflicting",
};

const PRIORITY_TEXT = { high: "High", medium: "Medium", low: "Low" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

// "2026-06-30" -> "30 June 2026"; any other text is returned unchanged.
export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ""));
  if (!match) return value;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : value;
}

// "Include Budget: INR 50000 in the agreed project scope." -> "Budget: INR 50000"
function deliverableText(text) {
  return String(text)
    .replace(/^Include\s+/, "")
    .replace(/\s+in the agreed project scope\.?$/, "")
    .replace(/(\d{4}-\d{2}-\d{2})/g, (iso) => formatDate(iso));
}
const FIRST_QUESTIONS = 3;

// Drop a quote already contained in a longer quote of the same field, and
// exact repeats, so the client's words are shown once.
function quoteList(quotes) {
  const texts = [...new Set(quotes.map((quote) => quote.text.trim()))];
  const kept = texts.filter(
    (text) => !texts.some((other) => other !== text && other.toLowerCase().includes(text.toLowerCase()))
  );
  return kept.map((text) => `“${text}”`).join(", ");
}

function capitalise(text) {
  const value = String(text ?? "");
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}

function sourceLabel(quotes) {
  return quotes.some((quote) => quote.sourceType === "reply") ? " (from a client reply)" : "";
}

function clarificationReason(field) {
  if (field.status === "conflicting") {
    return `The client gave different answers: ${quoteList(field.quotes)}${sourceLabel(field.quotes)}. Ask which one is correct.`;
  }
  const note = field.notes.find((text) => text && text.length < 200);
  if (field.quotes.length > 0) {
    return `The client said ${quoteList(field.quotes)}, which is not specific enough.${note ? ` ${note}` : ""}`;
  }
  return note || "The information given is not specific enough.";
}

export function buildReportBlocks(model) {
  const blocks = [];
  const { percentages: pct, counts } = model;

  blocks.push({ type: "title", text: model.reportTitle ?? "PROJECT BRIEF" });
  blocks.push({
    type: "subtitle",
    text: `Prepared by TrueBrief on ${formatDate(model.date)} · Version ${model.version} · ${
      model.isComplete ? "Ready for development" : "Clarification in progress"
    }`,
  });

  blocks.push({
    type: "table",
    columns: ["Field", "Information"],
    widths: [0.32, 0.68],
    rows: [
      ["Project Name", model.projectName],
      ["Project Type", model.projectType],
      ["Client Name", model.clientName],
      ["Confirmed", `${pct.confirmed}% (${counts.confirmed} of ${model.fields.length})`],
      ["Unclear", `${pct.unclear}% (${counts.unclear})`],
      ["Missing", `${pct.missing}% (${counts.missing})`],
      ["Conflicting", `${pct.conflicting}% (${counts.conflicting})`],
    ],
  });

  // 1. Overview: what the client wants, in one short paragraph.
  const confirmed = model.fields.filter((field) => field.status === "confirmed");
  const clarify = model.fields.filter(
    (field) => field.status === "conflicting" || (field.status !== "confirmed" && field.analysisLabel === "unclear")
  );
  const missing = model.fields.filter(
    (field) => field.status !== "confirmed" && field.status !== "conflicting" && field.analysisLabel !== "unclear"
  );

  let section = 0;
  const heading = (text) => {
    section += 1;
    blocks.push({ type: "heading", text: `${section}. ${text}` });
  };

  heading("Project overview");
  if (model.isComplete) {
    blocks.push({
      type: "paragraph",
      text: `Every requirement is confirmed with the client's own words. This brief is ready to hand to the team for ${model.projectType.toLowerCase()} work.`,
    });
  } else {
    blocks.push({
      type: "paragraph",
      text: `${counts.confirmed} of ${model.fields.length} requirements are confirmed with the client's own words. ${
        clarify.length + missing.length
      } still need the client's answer before work starts. Confirmed items below are safe to plan with; everything else is listed with the question to ask.`,
    });
  }

  // 2. Confirmed requirements: what is agreed, with the client's words.
  if (confirmed.length > 0) {
    heading("Confirmed requirements");
    blocks.push({
      type: "table",
      columns: ["Requirement", "Agreed detail", "Client's words"],
      widths: [0.24, 0.38, 0.38],
      rows: confirmed.map((field) => [field.label, capitalise(formatDate(field.value)), `${quoteList(field.quotes)}${sourceLabel(field.quotes)}`]),
    });
  }

  // 3. Needs clarification: unclear and conflicting items, with the reason.
  if (clarify.length > 0) {
    heading("Needs clarification");
    blocks.push({
      type: "table",
      columns: ["Requirement", "Status", "Why it needs the client"],
      widths: [0.24, 0.16, 0.6],
      rows: clarify.map((field) => [
        field.label,
        STATUS_TEXT[field.status === "conflicting" ? "conflicting" : "unclear"],
        clarificationReason(field),
      ]),
    });
  }

  // 4. Missing information.
  if (missing.length > 0) {
    heading("Missing information");
    blocks.push({ type: "paragraph", text: "The client has not mentioned these yet:" });
    blocks.push({ type: "bullets", items: missing.map((field) => field.label) });
  }

  // 5. Questions for the client: the most important first.
  if (model.openQuestions.length > 0) {
    heading("Questions for the client");
    const first = model.openQuestions.slice(0, FIRST_QUESTIONS);
    const later = model.openQuestions.slice(FIRST_QUESTIONS);
    blocks.push({ type: "paragraph", text: "Ask these first:" });
    blocks.push({
      type: "numbered",
      items: first.map((question) => `${question.text} (${question.field} · ${PRIORITY_TEXT[question.priority] ?? "Medium"} priority)`),
    });
    if (later.length > 0) {
      blocks.push({ type: "paragraph", text: "Ask later, once the answers above are in:" });
      blocks.push({ type: "bullets", items: later.map((question) => `${question.text} (${question.field})`) });
    }
  }

  // 6. Deliverables from the confirmed scope.
  const deliverables = model.checklist.filter((item) => item.group === "deliverable");
  if (deliverables.length > 0) {
    heading("Deliverables checklist");
    blocks.push({ type: "checklist", items: deliverables.map((item) => ({ text: deliverableText(item.text), checked: item.checked })) });
  }

  // 7. Client replies and what they changed.
  if (model.acceptedReplies.length > 0 || model.changeHistory.length > 0) {
    heading("Client replies and changes");
    if (model.acceptedReplies.length > 0) {
      blocks.push({
        type: "table",
        columns: ["Requirement", "Client's reply"],
        widths: [0.3, 0.7],
        rows: model.acceptedReplies.map((reply) => [reply.field, `“${reply.text}”`]),
      });
    }
    if (model.changeHistory.length > 0) {
      blocks.push({
        type: "bullets",
        items: model.changeHistory.map(
          (change) =>
            `Version ${change.version}: ${change.field} went from ${STATUS_TEXT[change.from] ?? change.from ?? "-"} to ${
              STATUS_TEXT[change.to] ?? change.to ?? "-"
            }`
        ),
      });
    }
  }

  // Next steps adapt to how complete the brief is.
  blocks.push({ type: "heading", text: "Next steps" });
  if (model.isComplete) {
    blocks.push({
      type: "bullets",
      items: [
        "Share this brief with the client for a final sign-off.",
        "Hand the confirmed requirements and deliverables to the team.",
        "Record any later change as a client reply in TrueBrief so this brief stays current.",
      ],
    });
  } else {
    const firstCount = Math.min(FIRST_QUESTIONS, model.openQuestions.length);
    blocks.push({
      type: "bullets",
      items: [
        firstCount > 0
          ? `Send the client the ${firstCount} question${firstCount === 1 ? "" : "s"} under “Ask these first”.`
          : "Ask the client about the items under “Needs clarification” and “Missing information”.",
        "Add each answer to TrueBrief as a client reply; this brief and its percentages update automatically.",
        "Start work once all high-priority questions are answered.",
      ],
    });
  }

  blocks.push({
    type: "note",
    text: "Generated by TrueBrief. Confirmed items quote the client word for word; nothing is assumed.",
  });

  return blocks;
}
