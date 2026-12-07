function normalizeValue(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function classifyChange(before, after) {
  if (before.label !== "conflicting" && after.label === "conflicting") {
    return "became_conflicting";
  }

  if (before.label === "conflicting" && after.label !== "conflicting") {
    return "conflict_resolved";
  }

  if (before.label === "missing" && after.label === "confirmed") {
    return "added";
  }

  if (before.label === "unclear" && after.label === "confirmed") {
    return "resolved";
  }

  if (before.label === "confirmed" && after.label === "missing") {
    return "removed";
  }

  if (
    before.label === "confirmed" &&
    after.label === "confirmed" &&
    normalizeValue(before.value) !== normalizeValue(after.value)
  ) {
    return "updated";
  }

  if (before.label !== after.label) {
    return "updated";
  }

  return null;
}