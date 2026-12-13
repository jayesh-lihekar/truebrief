// PDF export with pdf-lib. An embedded Noto Sans font (public/fonts) is
// required so characters such as ₹, é and curly quotes render.
//
// fonts: { regular: Uint8Array|ArrayBuffer, bold?: Uint8Array|ArrayBuffer }
// Returns the PDF bytes (Uint8Array).

import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { buildReportBlocks } from "./report.js";

const PAGE = { width: 595.28, height: 841.89, margin: 50 };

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
  pdf.setTitle(`${model.reportTitle ?? "PROJECT BRIEF"} – ${model.projectName ?? ""}`);
  pdf.setCreator("TrueBrief");

  // Full fonts: pdf-lib's subsetting drops most Noto Sans glyphs.
  const regular = await pdf.embedFont(fonts.regular, { subset: false });
  const bold = fonts.bold ? await pdf.embedFont(fonts.bold, { subset: false }) : regular;

  const BRAND = rgb(0.118, 0.302, 0.231);
  const INK = rgb(0.1, 0.1, 0.1);
  const MUTED = rgb(0.37, 0.42, 0.4);
  const LINE = rgb(0.79, 0.81, 0.8);
  const SHADE = rgb(0.953, 0.961, 0.949);
  const maxWidth = PAGE.width - PAGE.margin * 2;

  let page = pdf.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  function newPage() {
    page = pdf.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - PAGE.margin;
  }

  function ensure(height) {
    if (y - height < PAGE.margin) newPage();
  }

  function write(text, { size = 10.5, font = regular, indent = 0, gap = 4, color = INK } = {}) {
    for (const line of wrap(text, font, size, maxWidth - indent)) {
      ensure(size + 3);
      page.drawText(line, { x: PAGE.margin + indent, y: y - size, size, font, color });
      y -= size + 3;
    }
    y -= gap;
  }

  function drawTable(block) {
    const size = 9.5;
    const pad = 5;
    const lineHeight = size + 3;
    const widths = block.widths.map((fraction) => fraction * maxWidth);

    function rowLayout(cells, font) {
      const wrapped = cells.map((text, i) => wrap(String(text ?? ""), font, size, widths[i] - pad * 2));
      const height = Math.max(...wrapped.map((lines) => lines.length)) * lineHeight + pad * 2;
      return { wrapped, height };
    }

    function drawRow(cells, { header = false, shade = false } = {}) {
      const font = header ? bold : regular;
      const { wrapped, height } = rowLayout(cells, font);
      if (y - height < PAGE.margin) {
        newPage();
        if (!header) drawRow(block.columns, { header: true });
      }
      let x = PAGE.margin;
      wrapped.forEach((lines, i) => {
        page.drawRectangle({
          x, y: y - height, width: widths[i], height,
          color: header ? BRAND : shade ? SHADE : undefined,
          borderColor: LINE, borderWidth: 0.6,
        });
        lines.forEach((line, l) => {
          page.drawText(line, {
            x: x + pad,
            y: y - pad - size - l * lineHeight + 1,
            size, font,
            color: header ? rgb(1, 1, 1) : INK,
          });
        });
        x += widths[i];
      });
      y -= height;
    }

    drawRow(block.columns, { header: true });
    block.rows.forEach((row, r) => drawRow(row, { shade: r % 2 === 1 }));
    y -= 10;
  }

  for (const block of buildReportBlocks(model)) {
    switch (block.type) {
      case "title":
        write(block.text, { size: 22, font: bold, color: BRAND, gap: 2 });
        break;
      case "subtitle":
        write(block.text, { size: 9.5, color: MUTED, gap: 12 });
        break;
      case "heading":
        ensure(60);
        y -= 8;
        write(block.text, { size: 13.5, font: bold, color: BRAND, gap: 5 });
        break;
      case "paragraph":
        write(block.text, { gap: 5 });
        break;
      case "note":
        y -= 14;
        write(block.text, { size: 8.5, color: MUTED });
        break;
      case "table":
        drawTable(block);
        break;
      case "bullets":
        for (const item of block.items) write(`•  ${item}`, { indent: 8, gap: 2 });
        y -= 4;
        break;
      case "numbered":
        block.items.forEach((item, index) => write(`${index + 1}.  ${item}`, { indent: 8, gap: 2 }));
        y -= 4;
        break;
      case "checklist":
        for (const item of block.items) write(`${item.checked ? "[x]" : "[  ]"}  ${item.text}`, { indent: 8, gap: 2 });
        y -= 4;
        break;
      default:
        break;
    }
  }

  return pdf.save();
}
