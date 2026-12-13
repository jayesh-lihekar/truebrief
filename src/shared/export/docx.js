// Word (.docx) export with the docx package. Returns a docx Document;
// pack it with Packer.toBlob (browser) or Packer.toBuffer (Node).

import { Document, HeadingLevel, Paragraph, TextRun } from "docx";

const QUOTE_SOURCE = { original: "original request", reply: "accepted reply" };

function heading(text, level) {
  return new Paragraph({ text, heading: level });
}

function bullet(text) {
  return new Paragraph({ text, bullet: { level: 0 } });
}

export function exportToDocx(model) {
  const children = [
    heading(model.title, HeadingLevel.TITLE),
    new Paragraph(`Date: ${model.date} · Version ${model.version}`),
    heading("Requirements", HeadingLevel.HEADING_1),
  ];

  for (const field of model.fields) {
    children.push(heading(field.label, HeadingLevel.HEADING_2));
    children.push(new Paragraph({ children: [new TextRun({ text: field.display, bold: true })] }));
    for (const quote of field.quotes) {
      children.push(bullet(`“${quote.text}” (${QUOTE_SOURCE[quote.sourceType] ?? "source"})`));
    }
  }

  children.push(heading("Deliverables checklist", HeadingLevel.HEADING_1));
  const deliverables = model.checklist.filter((item) => item.group === "deliverable");
  if (deliverables.length === 0) children.push(new Paragraph("No confirmed deliverables yet."));
  for (const item of deliverables) children.push(bullet(`${item.checked ? "☑" : "☐"} ${item.text}`));

  const blockers = model.checklist.filter((item) => item.group !== "deliverable");
  if (blockers.length > 0) {
    children.push(heading("Resolve before starting", HeadingLevel.HEADING_1));
    for (const item of blockers) children.push(bullet(item.text));
  }

  children.push(heading("Open questions", HeadingLevel.HEADING_1));
  if (model.openQuestions.length === 0) children.push(new Paragraph("No open questions."));
  model.openQuestions.forEach((question, index) =>
    children.push(new Paragraph(`${index + 1}. ${question.text} (${question.field})`))
  );

  children.push(heading("Accepted client replies", HeadingLevel.HEADING_1));
  if (model.acceptedReplies.length === 0) children.push(new Paragraph("No accepted replies."));
  for (const reply of model.acceptedReplies) children.push(bullet(`${reply.field}: “${reply.text}”`));

  children.push(heading("Change history", HeadingLevel.HEADING_1));
  if (model.changeHistory.length === 0) children.push(new Paragraph("No changes yet."));
  for (const change of model.changeHistory) {
    children.push(bullet(`Version ${change.version}: ${change.field} ${change.from ?? "-"} → ${change.to ?? "-"} (${change.changeType})`));
  }

  return new Document({ creator: "TrueBrief", title: model.title, sections: [{ children }] });
}
