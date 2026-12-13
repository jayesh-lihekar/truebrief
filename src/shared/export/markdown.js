// Markdown export, built directly from the export model.

function escapeMarkdown(text) {
  return String(text ?? "").replace(/([\\`*_[\]#|<>])/g, "\\$1").replace(/\n/g, " ");
}

const QUOTE_SOURCE = { original: "original request", reply: "accepted reply" };

export function exportToMarkdown(model) {
  const lines = [`# ${escapeMarkdown(model.title)}`, "", `Date: ${model.date}  `, `Version: ${model.version}`, ""];

  lines.push("## Requirements", "");
  for (const field of model.fields) {
    lines.push(`### ${escapeMarkdown(field.label)}`, "", `**${escapeMarkdown(field.display)}**`);
    for (const quote of field.quotes) {
      lines.push(`- "${escapeMarkdown(quote.text)}" (${QUOTE_SOURCE[quote.sourceType] ?? "source"})`);
    }
    lines.push("");
  }

  const deliverables = model.checklist.filter((item) => item.group === "deliverable");
  const blockers = model.checklist.filter((item) => item.group !== "deliverable");
  lines.push("## Deliverables checklist", "");
  if (deliverables.length === 0) lines.push("_No confirmed deliverables yet._");
  for (const item of deliverables) lines.push(`- [${item.checked ? "x" : " "}] ${escapeMarkdown(item.text)}`);
  lines.push("");
  if (blockers.length > 0) {
    lines.push("## Resolve before starting", "");
    for (const item of blockers) lines.push(`- [${item.checked ? "x" : " "}] ${escapeMarkdown(item.text)}`);
    lines.push("");
  }

  lines.push("## Open questions", "");
  if (model.openQuestions.length === 0) lines.push("_No open questions._");
  model.openQuestions.forEach((question, index) =>
    lines.push(`${index + 1}. ${escapeMarkdown(question.text)} (${escapeMarkdown(question.field)})`)
  );
  lines.push("");

  lines.push("## Accepted client replies", "");
  if (model.acceptedReplies.length === 0) lines.push("_No accepted replies._");
  for (const reply of model.acceptedReplies) {
    lines.push(`- ${escapeMarkdown(reply.field)}: "${escapeMarkdown(reply.text)}"`);
  }
  lines.push("");

  lines.push("## Change history", "");
  if (model.changeHistory.length === 0) lines.push("_No changes yet._");
  for (const change of model.changeHistory) {
    lines.push(
      `- Version ${change.version}: ${escapeMarkdown(change.field)} ${change.from ?? "-"} → ${change.to ?? "-"} (${change.changeType})`
    );
  }
  lines.push("");

  return lines.join("\n");
}
