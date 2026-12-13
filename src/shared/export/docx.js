// Word (.docx) export: draws the universal report blocks (see report.js).
// Returns a docx Document; pack it with Packer.toBlob (browser) or
// Packer.toBuffer (Node).

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { buildReportBlocks } from "./report.js";

const BRAND = "1E4D3B";
const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "C9CFCB" };
const TABLE_WIDTH = 9360; // twips: 6.5 inches of text width

function cell(text, { header = false, width, shade } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    shading: header
      ? { type: ShadingType.CLEAR, fill: BRAND, color: "auto" }
      : shade
        ? { type: ShadingType.CLEAR, fill: "F3F5F2", color: "auto" }
        : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [new TextRun({ text: String(text ?? ""), bold: header, color: header ? "FFFFFF" : undefined, size: 20 })],
      }),
    ],
  });
}

function table(block) {
  const widths = block.widths.map((fraction) => Math.round(TABLE_WIDTH * fraction));
  const rows = [
    new TableRow({ tableHeader: true, children: block.columns.map((text, i) => cell(text, { header: true, width: widths[i] })) }),
    ...block.rows.map(
      (row, r) => new TableRow({ children: row.map((text, i) => cell(text, { width: widths[i], shade: r % 2 === 1 })) })
    ),
  ];
  return new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    borders: { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER, insideHorizontal: BORDER, insideVertical: BORDER },
    rows,
  });
}

export function exportToDocx(model) {
  const children = [];
  for (const block of buildReportBlocks(model)) {
    switch (block.type) {
      case "title":
        children.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { after: 80 },
            children: [new TextRun({ text: block.text, bold: true, size: 40, color: BRAND })],
          })
        );
        break;
      case "subtitle":
        children.push(new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: block.text, italics: true, color: "5F6B66", size: 19 })] }));
        break;
      case "heading":
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 320, after: 120 },
            children: [new TextRun({ text: block.text, bold: true, color: BRAND, size: 26 })],
          })
        );
        break;
      case "paragraph":
        children.push(new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: block.text, size: 21 })] }));
        break;
      case "note":
        children.push(new Paragraph({ spacing: { before: 360 }, children: [new TextRun({ text: block.text, italics: true, color: "5F6B66", size: 18 })] }));
        break;
      case "table":
        children.push(table(block), new Paragraph({ spacing: { after: 120 }, children: [] }));
        break;
      case "bullets":
        for (const item of block.items) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: item, size: 21 })] }));
        break;
      case "numbered":
        block.items.forEach((item, index) =>
          children.push(new Paragraph({ indent: { left: 360 }, children: [new TextRun({ text: `${index + 1}. ${item}`, size: 21 })] }))
        );
        break;
      case "checklist":
        for (const item of block.items) {
          children.push(new Paragraph({ indent: { left: 360 }, children: [new TextRun({ text: `${item.checked ? "☑" : "☐"} ${item.text}`, size: 21 })] }));
        }
        break;
      default:
        break;
    }
  }

  return new Document({
    creator: "TrueBrief",
    title: `${model.reportTitle ?? "PROJECT BRIEF"} – ${model.projectName ?? ""}`,
    styles: { default: { document: { run: { font: "Calibri" } } } },
    sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1440, right: 1440 } } }, children }],
  });
}
