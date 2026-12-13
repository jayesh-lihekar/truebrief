// Safe download names such as "truebrief-business-website-2026-12-13.md".
export function exportFileName(project, date, extension) {
  const slug = String(project ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "brief";
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? date : "undated";
  return `truebrief-${slug}-${safeDate}.${extension}`;
}
