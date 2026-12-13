// Markdown export: draws the universal report blocks (see report.js).

import { buildReportBlocks } from "./report.js";

function escapeMarkdown(text) {
  return String(text ?? "").replace(/([\\`*_[\]#|<>])/g, "\\$1").replace(/\n/g, " ");
}

export function exportToMarkdown(model) {
  const lines = [];
  for (const block of buildReportBlocks(model)) {
    switch (block.type) {
      case "title":
        lines.push(`# ${escapeMarkdown(block.text)}`, "");
        break;
      case "subtitle":
        lines.push(`_${escapeMarkdown(block.text)}_`, "");
        break;
      case "heading":
        lines.push(`## ${escapeMarkdown(block.text)}`, "");
        break;
      case "paragraph":
        lines.push(escapeMarkdown(block.text), "");
        break;
      case "note":
        lines.push("---", "", `_${escapeMarkdown(block.text)}_`, "");
        break;
      case "table":
        lines.push(`| ${block.columns.map(escapeMarkdown).join(" | ")} |`);
        lines.push(`| ${block.columns.map(() => "---").join(" | ")} |`);
        for (const row of block.rows) lines.push(`| ${row.map(escapeMarkdown).join(" | ")} |`);
        lines.push("");
        break;
      case "bullets":
        for (const item of block.items) lines.push(`- ${escapeMarkdown(item)}`);
        lines.push("");
        break;
      case "numbered":
        block.items.forEach((item, index) => lines.push(`${index + 1}. ${escapeMarkdown(item)}`));
        lines.push("");
        break;
      case "checklist":
        for (const item of block.items) lines.push(`- [${item.checked ? "x" : " "}] ${escapeMarkdown(item.text)}`);
        lines.push("");
        break;
      default:
        break;
    }
  }
  return lines.join("\n");
}
