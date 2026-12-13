/**
 * TrueBrief V1 Vague Language Registry.
 *
 * A vague term creates an Unclear candidate.
 * It never creates a Confirmed requirement.
 */

export const VAGUE_TERMS = Object.freeze([
  {
    term: "as soon as possible",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "at the earliest",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "immediately",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "quickly",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "soon",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "asap",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "end of next month",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "end of this month",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "end of the month",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "next month",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "this month",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "next week",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "this week",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "end of the week",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "end of the year",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "next year",
    fields: ["deadline"],
    kind: "vague",
  },
  {
    term: "modern",
    fields: ["designDirection"],
    kind: "vague",
  },
  {
    term: "contemporary",
    fields: ["designDirection"],
    kind: "vague",
  },
  {
    term: "simple",
    fields: ["designDirection", "features"],
    kind: "vague",
  },
  {
    term: "clean",
    fields: ["designDirection"],
    kind: "vague",
  },
  {
    term: "professional",
    fields: ["designDirection"],
    kind: "vague",
  },
  {
    term: "user-friendly",
    fields: ["designDirection", "features"],
    kind: "vague",
  },
  {
    term: "intuitive",
    fields: ["designDirection", "features"],
    kind: "vague",
  },
  {
    term: "reasonable",
    fields: ["budget"],
    kind: "vague",
  },
  {
    term: "affordable",
    fields: ["budget"],
    kind: "vague",
  },
  {
    term: "inexpensive",
    fields: ["budget"],
    kind: "vague",
  },
  {
    term: "cheap",
    fields: ["budget"],
    kind: "vague",
  },
  {
    term: "low-cost",
    fields: ["budget"],
    kind: "vague",
  },
  {
    term: "some",
    fields: ["pagesAndScope", "features", "contentAndAssets"],
    kind: "vague",
  },
  {
    term: "several",
    fields: ["pagesAndScope", "features"],
    kind: "vague",
  },
  {
    term: "multiple",
    fields: ["pagesAndScope", "features"],
    kind: "vague",
  },
  {
    term: "a few",
    fields: ["pagesAndScope", "features"],
    kind: "vague",
  },
  {
    term: "various",
    fields: ["pagesAndScope", "features"],
    kind: "vague",
  },
]);

// Compatibility map for simpler dictionary lookups.
export const VAGUE_WORDS = Object.freeze(
  Object.fromEntries(
    VAGUE_TERMS.map((entry) => [
      entry.term,
      Object.freeze([...entry.fields]),
    ])
  )
);