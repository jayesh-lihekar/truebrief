// Project name and client name from the conversation.
//
// Works on the original (case-preserved) text: names are recognised by
// their capital letters after a clear phrase, so ordinary words are never
// taken as names. Later sources (accepted replies) win over earlier ones.

const NAME_WORD = "[A-Z][A-Za-z0-9&'’-]*";
const NAME = `${NAME_WORD}(?:\\s+(?:(?:&|and|of|the)\\s+)?${NAME_WORD})*`;

const BUSINESS_NOUNS =
  "bakery|cafe|café|restaurant|studio|shop|store|salon|gym|clinic|school|academy|agency|company|startup|brand|business|firm|hotel|boutique|channel|podcast|band|event|wedding|nonprofit|ngo|charity|app|project";

const PROJECT_PATTERNS = [
  // "called Sweet Crumbs", "named Sweet Crumbs"
  new RegExp(`\\b(?:called|named)\\s+(${NAME})`, "g"),
  // "for my bakery Sweet Crumbs", "for our studio Sunrise Yoga"
  new RegExp(`\\b[Ff]or\\s+(?:[Mm]y|[Oo]ur|[Tt]he)\\s+(?:new\\s+)?(?:${BUSINESS_NOUNS})\\s+(${NAME})`, "g"),
  // "website for Green Plate Restaurant", "from Sunrise Yoga Studio"
  new RegExp(`\\b(?:for|from|at)\\s+(${NAME})`, "g"),
];

const CLIENT_PATTERNS = [
  // "I'm Priya", "I am Priya Sharma", "my name is Priya", "this is Priya"
  new RegExp(`\\b(?:I'm|I’m|I am|my name is|My name is|this is|This is)\\s+(${NAME_WORD}(?:\\s+${NAME_WORD})?)`, "g"),
  // "Thanks, Priya" / "Regards,\nPriya" at the end of a message
  new RegExp(`\\b(?:Thanks|Thank you|Regards|Best|Cheers|Sincerely),?\\s*\\n?\\s*(${NAME_WORD}(?:\\s+${NAME_WORD})?)\\s*$`, "g"),
];

// Capitalised words that start sentences or name things that are not a
// project or a person.
const NOT_A_NAME = new Set([
  "I", "We", "Our", "My", "The", "A", "An", "This", "That", "Please", "Hi", "Hello",
  "Home", "About", "Contact", "Services", "Website", "Web", "App", "Logo", "Budget",
  "Deadline", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
  "January", "February", "March", "April", "May", "June", "July", "August", "September",
  "October", "November", "December", "INR", "USD", "Rs", "Next", "React", "Angular",
  "Vue", "WordPress", "Shopify", "Netlify", "Vercel", "Google", "Instagram", "Facebook",
  "WhatsApp", "YouTube", "Mumbai", "Delhi", "India", "Bangalore", "Pune", "London",
]);

function clean(raw) {
  const words = String(raw).trim().replace(/[.,;:!?]+$/, "").split(/\s+/);
  // Drop trailing joining words ("Sweet Crumbs and").
  while (words.length && /^(?:&|and|of|the)$/i.test(words[words.length - 1])) words.pop();
  if (words.length === 0 || words.length > 6) return null;
  if (NOT_A_NAME.has(words[0]) && words.length === 1) return null;
  if (words.every((word) => NOT_A_NAME.has(word))) return null;
  return words.join(" ").slice(0, 120);
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const name = clean(match[1]);
      if (name) return name;
    }
  }
  return null;
}

/** sources: [{ text, sourceType, sequence }] in conversation order. */
export function detectProjectIdentity(sources) {
  let projectName = null;
  let clientName = null;
  for (const source of sources) {
    const text = String(source?.text ?? "");
    projectName = firstMatch(text, PROJECT_PATTERNS) ?? projectName;
    clientName = firstMatch(text, CLIENT_PATTERNS) ?? clientName;
  }
  if (clientName && projectName && clientName === projectName) projectName = null;
  return { projectName, clientName };
}
