// PDF export with pdf-lib. An embedded Noto Sans font (public/fonts) is
// required so characters such as ₹, é and curly quotes render.
//
// fonts: { regular: Uint8Array|ArrayBuffer, bold?: Uint8Array|ArrayBuffer }
// Returns the PDF bytes (Uint8Array).

import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const PAGE = { width: 595.28, height: 841.89, margin: 50 };
const QUOTE_SOURCE = { original: "original request", reply: "accepted reply" };

function wrap(text, font, size, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      // Break very long words so they never run off the page.
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > maxWidth) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

export async function exportToPdf(model, fonts) {
  if (!fonts?.regular) throw new Error("A font is required for the PDF export.");

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(model.title);
  pdf.setCreator("TrueBrief");

  const regular = await pdf.embedFont(fonts.regular, { subset: false });
  const bold = fonts.bold ? await pdf.embedFont(fonts.bold, { subset: false }) : regular;

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;
  const maxWidth = PAGE.width - PAGE.margin * 2;

  function write(text, { size = 10.5, font = regular, indent = 0, gap = 4, color = rgb(0.1, 0.1, 0.1) } = {}) {
    for (const line of wrap(text, font, size, maxWidth - indent)) {
      if (y - size < PAGE.margin) {
        page = pdf.addPage([PAGE.width, PAGE.height]);
        y = PAGE.height - PAGE.margin;
      }
      page.drawText(line, { x: PAGE.margin + indent, y: y - size, size, font, color });
      y -= size + 3;
    }
    y -= gap;
  }

  write(model.title, { size: 18, font: bold, gap: 6 });
  write(`Date: ${model.date} · Version ${model.version}`, { size: 9.5, gap: 12 });

  write("Requirements", { size: 14, font: bold, gap: 6 });
  for (const field of model.fields) {
    write(field.label, { size: 11.5, font: bold, gap: 1 });
    write(field.display, { gap: 2 });
    for (const quote of field.quotes) {
      write(`“${quote.text}” (${QUOTE_SOURCE[quote.sourceType] ?? "source"})`, {
        size: 9.5, indent: 12, gap: 1, color: rgb(0.3, 0.3, 0.3),
      });
    }
    y -= 4;
  }

  write("Deliverables checklist", { size: 14, font: bold, gap: 6 });
  const deliverables = model.checklist.filter((item) => item.group === "deliverable");
  if (deliverables.length === 0) write("No confirmed deliverables yet.");
  for (const item of deliverables) write(`${item.checked ? "[x]" : "[ ]"} ${item.text}`, { indent: 8 });

  const blockers = model.checklist.filter((item) => item.group !== "deliverable");
  if (blockers.length > 0) {
    write("Resolve before starting", { size: 14, font: bold, gap: 6 });
    for (const item of blockers) write(`• ${item.text}`, { indent: 8 });
  }

  write("Open questions", { size: 14, font: bold, gap: 6 });
  if (model.openQuestions.length === 0) write("No open questions.");
  model.openQuestions.forEach((question, index) =>
    write(`${index + 1}. ${question.text} (${question.field})`, { indent: 8 })
  );

  write("Accepted client replies", { size: 14, font: bold, gap: 6 });
  if (model.acceptedReplies.length === 0) write("No accepted replies.");
  for (const reply of model.acceptedReplies) write(`• ${reply.field}: “${reply.text}”`, { indent: 8 });

  write("Change history", { size: 14, font: bold, gap: 6 });
  if (model.changeHistory.length === 0) write("No changes yet.");
  for (const change of model.changeHistory) {
    write(`• Version ${change.version}: ${change.field} ${change.from ?? "-"} → ${change.to ?? "-"} (${change.changeType})`, { indent: 8 });
  }

  return pdf.save();
}
