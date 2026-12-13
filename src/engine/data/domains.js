/**
 * Industry profiles.
 *
 * TrueBrief keeps the same 13 requirement slots for every project, but each
 * industry gives them its own meaning, label and question. A video project
 * is asked about "Videos, length and deliverables", not about web pages.
 *
 * Each profile has:
 *   id, label           - the project type shown in the brief
 *   projectTypeAliases  - client words that identify the industry
 *   aliases             - extra words for other slots in this industry
 *   labels / questions  - slot labels and questions that replace the
 *                         general ones (only where they differ)
 */

export const GENERAL_LABELS = Object.freeze({
  projectType: "Project Type",
  pagesAndScope: "Scope and Deliverables",
  features: "Key Requirements",
  contentAndAssets: "Content and Materials",
  designDirection: "Style and Creative Direction",
  deadline: "Deadline",
  budget: "Budget",
  technologyAndHosting: "Tools, Formats and Platform",
  responsibilities: "Responsibilities",
  definitionOfDone: "Definition of Done",
  revisionPolicy: "Revision Policy",
  targetAudience: "Target Audience",
  supportAndMaintenance: "Support After Delivery",
});

export const GENERAL_QUESTIONS = Object.freeze({
  projectType: "What kind of project is this, in a sentence?",
  pagesAndScope: "What exactly should be delivered at the end?",
  features: "What are the must-have requirements?",
  contentAndAssets: "Which materials will you provide, and which should we create?",
  designDirection: "Do you have a style or examples you like?",
  deadline: "What is the exact deadline?",
  budget: "What budget is approved for this project?",
  technologyAndHosting: "Are there required tools, file formats or platforms?",
  responsibilities: "Who is responsible for each part on your side?",
  definitionOfDone: "How will you decide the work is finished and approved?",
  revisionPolicy: "How many rounds of changes do you expect?",
  targetAudience: "Who is this for?",
  supportAndMaintenance: "Do you need any support after delivery?",
});

export const DOMAINS = Object.freeze([
  {
    id: "website",
    label: "Website",
    projectTypeAliases: [],
    aliases: [
      { fieldId: "pagesAndScope", value: "Menu", aliases: ["menu", "food menu", "restaurant menu"] },
      { fieldId: "features", value: "Online ordering", aliases: ["online ordering", "online orders", "order online", "food ordering"] },
      { fieldId: "features", value: "Table booking", aliases: ["table booking", "table reservation", "table reservations"] },
    ],
    labels: {
      pagesAndScope: "Pages and Scope",
      features: "Features",
      contentAndAssets: "Content and Assets",
      designDirection: "Design Direction",
      technologyAndHosting: "Technology and Hosting",
      supportAndMaintenance: "Support and Maintenance",
    },
    questions: {
      projectType: "What type of website do you need?",
      pagesAndScope: "Which pages and sections are required?",
      features: "Which specific features must be included?",
      contentAndAssets: "Who will provide the content, images, and other assets?",
      designDirection: "Can you share examples or references for the desired design?",
      technologyAndHosting: "Are there any required technologies or hosting preferences?",
      supportAndMaintenance: "Is ongoing support or maintenance required?",
    },
  },
  {
    id: "mobile_app",
    label: "Mobile app",
    projectTypeAliases: [
      { value: "Mobile application", aliases: ["android and ios app", "ios and android app", "android and ios", "ios and android", "android app", "ios app", "iphone app", "fitness app", "mobile application", "mobile app"] },
    ],
    aliases: [
      { fieldId: "technologyAndHosting", value: "Android", aliases: ["android"] },
      { fieldId: "technologyAndHosting", value: "iOS", aliases: ["ios", "iphone"] },
      { fieldId: "technologyAndHosting", value: "Flutter", aliases: ["flutter"] },
      { fieldId: "technologyAndHosting", value: "App Store and Play Store release", aliases: ["play store", "app store"] },
      { fieldId: "features", value: "Push notifications", aliases: ["push notifications", "push notification"] },
      { fieldId: "features", value: "Workout tracking", aliases: ["workout tracking", "fitness tracking", "activity tracking"] },
      { fieldId: "features", value: "In-app purchases", aliases: ["in-app purchases", "in app purchases"] },
      { fieldId: "features", value: "Offline mode", aliases: ["offline mode", "works offline"] },
    ],
    labels: {
      pagesAndScope: "Screens and Scope",
      features: "App Features",
      technologyAndHosting: "Platforms and Technology",
      supportAndMaintenance: "Support and Updates",
    },
    questions: {
      projectType: "What should the app do for its users?",
      pagesAndScope: "Which main screens does the app need?",
      features: "Which features must the app have at launch?",
      technologyAndHosting: "Is it for Android, iOS or both? Any required technology?",
      supportAndMaintenance: "Do you need updates and support after the app is released?",
    },
  },
  {
    id: "software",
    label: "Software development",
    projectTypeAliases: [
      { value: "Software development", aliases: ["software development", "custom software", "crm system", "erp system", "inventory system", "management system", "chrome extension", "browser extension", "api integration", "automation script", "chatbot", "crm", "erp", "saas", "crm software", "billing software", "pos system", "inventory management"] },
    ],
    aliases: [
      { fieldId: "features", value: "User roles", aliases: ["user roles", "admin panel", "admin dashboard"] },
      { fieldId: "features", value: "Reports", aliases: ["reports", "reporting"] },
      { fieldId: "features", value: "Lead tracking", aliases: ["lead tracking", "lead management"] },
      { fieldId: "features", value: "Email integration", aliases: ["email integration"] },
    ],
    labels: {
      pagesAndScope: "Modules and Scope",
      features: "Functional Requirements",
      technologyAndHosting: "Technology and Deployment",
      supportAndMaintenance: "Support and Maintenance",
    },
    questions: {
      pagesAndScope: "Which modules or parts must the software include?",
      features: "Which functions must work on day one?",
      technologyAndHosting: "Is there a required technology, or where should it run?",
    },
  },
  {
    id: "video",
    label: "Video production and editing",
    projectTypeAliases: [
      { value: "Wedding video editing", aliases: ["wedding footage", "wedding video", "wedding film"] },
      { value: "Video editing", aliases: ["video editing", "edit my video", "edit our video", "edited into", "highlight reel", "highlights reel", "video editor", "edit the footage", "footage edited", "reels editing", "youtube video editing"] },
      { value: "Video production", aliases: ["video production", "promo video", "promotional video", "explainer video", "ad film", "corporate video", "product video", "music video", "intro video", "youtube intro", "channel intro", "intro animation", "logo animation", "youtube video"] },
      { value: "Animation", aliases: ["animated video", "2d animation", "3d animation", "motion graphics"] },
    ],
    aliases: [
      { fieldId: "pagesAndScope", value: "Highlight reel", aliases: ["highlight reel", "highlights reel"] },
      { fieldId: "pagesAndScope", value: "Short-form reels", aliases: ["instagram reels", "short reels", "youtube shorts"] },
      { fieldId: "features", value: "Music", aliases: ["background music", "with music", "music"] },
      { fieldId: "features", value: "Color grading", aliases: ["colour grading", "color grading", "colour correction", "color correction"] },
      { fieldId: "features", value: "Subtitles", aliases: ["subtitles", "captions"] },
      { fieldId: "features", value: "Transitions", aliases: ["transitions"] },
      { fieldId: "features", value: "Voice-over", aliases: ["voice-over", "voice over", "voiceover"] },
      { fieldId: "features", value: "Motion graphics", aliases: ["motion graphics", "lower thirds"] },
      { fieldId: "contentAndAssets", value: "Raw footage", aliases: ["raw footage", "footage", "video clips"] },
      { fieldId: "technologyAndHosting", value: "4K resolution", aliases: ["4k"] },
      { fieldId: "technologyAndHosting", value: "Full HD (1080p)", aliases: ["1080p", "full hd"] },
      { fieldId: "technologyAndHosting", value: "MP4", aliases: ["mp4"] },
      { fieldId: "technologyAndHosting", value: "MOV", aliases: ["mov"] },
      { fieldId: "technologyAndHosting", value: "Vertical 9:16", aliases: ["9:16", "vertical video"] },
      { fieldId: "technologyAndHosting", value: "Widescreen 16:9", aliases: ["16:9"] },
    ],
    labels: {
      pagesAndScope: "Videos, Length and Deliverables",
      features: "Editing Requirements",
      contentAndAssets: "Footage and Materials",
      designDirection: "Style and Mood",
      technologyAndHosting: "Format, Resolution and Platform",
      supportAndMaintenance: "Raw Files and After Delivery",
    },
    questions: {
      projectType: "What kind of video is this, and where will it be shown?",
      pagesAndScope: "How many videos do you need, and how long should each be?",
      features: "What should the edit include (music, color grading, subtitles, graphics)?",
      contentAndAssets: "How much footage is there, and how will you share it?",
      designDirection: "What mood or style do you want? Any reference videos?",
      technologyAndHosting: "Which format, resolution and aspect ratio do you need?",
      definitionOfDone: "Who approves the final cut, and how?",
      revisionPolicy: "How many rounds of changes do you expect on the edit?",
      supportAndMaintenance: "Do you need the project files or extra versions later?",
    },
  },
  {
    id: "graphic_design",
    label: "Graphic design",
    projectTypeAliases: [
      { value: "Logo and brand identity", aliases: ["logo design", "design a logo", "new logo", "brand identity", "branding", "logo and business card", "logo and visiting card", "need a logo", "create a logo", "make a logo", "logo for my", "logo for our"] },
      { value: "Graphic design", aliases: ["graphic design", "graphic designer", "design a poster", "design a flyer", "design a brochure", "packaging design", "label design", "menu design", "social media posts", "social media creatives", "banner design", "business card design", "visiting card", "visiting cards"] },
      { value: "UI/UX design", aliases: ["ui/ux design", "ui design", "ux design", "figma design", "app design"] },
    ],
    aliases: [
      { fieldId: "pagesAndScope", value: "Logo", aliases: ["a logo", "logo design", "new logo"] },
      { fieldId: "pagesAndScope", value: "Business card", aliases: ["business card", "business cards", "visiting card"] },
      { fieldId: "pagesAndScope", value: "Poster", aliases: ["poster", "posters"] },
      { fieldId: "pagesAndScope", value: "Flyer", aliases: ["flyer", "flyers"] },
      { fieldId: "pagesAndScope", value: "Social media posts", aliases: ["social media posts", "instagram posts"] },
      { fieldId: "pagesAndScope", value: "Logo concepts", aliases: ["logo concepts", "concepts"] },
      { fieldId: "designDirection", value: "Warm colors", aliases: ["warm colours", "warm colors"] },
      { fieldId: "designDirection", value: "Playful style", aliases: ["playful style", "playful"] },
      { fieldId: "designDirection", value: "Minimal style", aliases: ["minimal style", "minimalist", "minimal"] },
      { fieldId: "designDirection", value: "Luxury style", aliases: ["luxury", "premium look"] },
      { fieldId: "designDirection", value: "Vintage style", aliases: ["vintage", "retro"] },
      { fieldId: "technologyAndHosting", value: "Vector files (AI/SVG)", aliases: ["vector files", "svg", "ai file", "illustrator file"] },
      { fieldId: "technologyAndHosting", value: "PNG", aliases: ["png"] },
      { fieldId: "technologyAndHosting", value: "Print-ready PDF", aliases: ["print-ready", "print ready"] },
      { fieldId: "technologyAndHosting", value: "Figma", aliases: ["figma"] },
      { fieldId: "technologyAndHosting", value: "Canva", aliases: ["canva"] },
    ],
    labels: {
      pagesAndScope: "Design Items",
      features: "Design Requirements",
      contentAndAssets: "Brand Materials Provided",
      designDirection: "Style, Colors and Mood",
      technologyAndHosting: "File Formats and Tools",
      supportAndMaintenance: "Source Files and Usage",
    },
    questions: {
      projectType: "What do you need designed, and where will it be used?",
      pagesAndScope: "Which items should be designed, and how many concepts do you want?",
      features: "What must the design include (text, tagline, contact details)?",
      contentAndAssets: "Do you have a logo, brand colors or fonts to share?",
      designDirection: "Which colors and style do you like? Any examples?",
      technologyAndHosting: "Which file formats do you need (print PDF, PNG, vector)?",
      supportAndMaintenance: "Do you need the editable source files?",
    },
  },
  {
    id: "marketing",
    label: "Digital marketing",
    projectTypeAliases: [
      { value: "Digital marketing", aliases: ["digital marketing", "social media marketing", "social media management", "instagram marketing", "marketing campaign", "ad campaign", "facebook ads", "google ads", "meta ads", "performance marketing", "influencer marketing", "email marketing"] },
      { value: "SEO", aliases: ["seo services", "search engine optimisation", "search engine optimization", "improve our seo", "rank on google", "seo for", "local seo", "seo and social media"] },
    ],
    aliases: [
      { fieldId: "technologyAndHosting", value: "Instagram", aliases: ["instagram"] },
      { fieldId: "technologyAndHosting", value: "Facebook", aliases: ["facebook"] },
      { fieldId: "technologyAndHosting", value: "LinkedIn", aliases: ["linkedin"] },
      { fieldId: "technologyAndHosting", value: "Google Ads", aliases: ["google ads"] },
      { fieldId: "technologyAndHosting", value: "YouTube", aliases: ["youtube"] },
      { fieldId: "features", value: "Content calendar", aliases: ["content calendar", "posting schedule"] },
      { fieldId: "features", value: "Monthly reports", aliases: ["monthly report", "monthly reports", "analytics report"] },
      { fieldId: "features", value: "Lead generation", aliases: ["lead generation", "more leads", "generate leads"] },
    ],
    labels: {
      pagesAndScope: "Campaign Scope and Deliverables",
      features: "Goals and Activities",
      contentAndAssets: "Content and Brand Materials",
      designDirection: "Tone and Creative Direction",
      technologyAndHosting: "Channels and Platforms",
      definitionOfDone: "Success Measures",
      supportAndMaintenance: "Ongoing Management",
    },
    questions: {
      projectType: "What do you want the marketing to achieve?",
      pagesAndScope: "What should we deliver each month (posts, ads, reports)?",
      features: "What is the main goal: followers, leads or sales?",
      technologyAndHosting: "Which channels should we use?",
      definitionOfDone: "How will you measure success (leads, sales, reach)?",
      supportAndMaintenance: "Is this a one-time campaign or ongoing monthly work?",
    },
  },
  {
    id: "content",
    label: "Content creation",
    projectTypeAliases: [
      { value: "Content writing", aliases: ["content writing", "copywriting", "blog posts", "blog articles", "articles written", "write articles", "write blogs", "website copy", "product descriptions written"] },
      { value: "Photography", aliases: ["photography", "photo shoot", "photoshoot", "product photography"] },
      { value: "Podcast production", aliases: ["podcast editing", "podcast production"] },
    ],
    aliases: [
      { fieldId: "pagesAndScope", value: "Articles", aliases: ["articles", "blog posts"] },
      { fieldId: "features", value: "SEO keywords", aliases: ["seo keywords", "keywords"] },
    ],
    labels: {
      pagesAndScope: "Pieces, Length and Deliverables",
      features: "Content Requirements",
      contentAndAssets: "Source Material Provided",
      designDirection: "Tone and Style",
      technologyAndHosting: "Format and Publishing Platform",
      supportAndMaintenance: "Ongoing Content",
    },
    questions: {
      pagesAndScope: "How many pieces do you need, and how long should each be?",
      features: "What must the content cover or include?",
      designDirection: "Which tone do you want (formal, friendly, expert)?",
      technologyAndHosting: "Where will it be published, and in which format?",
    },
  },
  {
    id: "event",
    label: "Event management",
    projectTypeAliases: [
      { value: "Product launch event", aliases: ["product launch event", "launch event"] },
      { value: "Wedding planning", aliases: ["wedding planning", "plan our wedding", "plan my wedding"] },
      { value: "Corporate event", aliases: ["corporate event", "conference", "seminar", "annual day", "company offsite"] },
      { value: "Event management", aliases: ["event management", "event planning", "organising an event", "organizing an event", "organise an event", "organize an event", "birthday party", "party for", "exhibition stall"] },
    ],
    aliases: [
      { fieldId: "pagesAndScope", value: "Guest count", aliases: ["guests", "attendees", "people attending"] },
      { fieldId: "features", value: "Venue", aliases: ["venue"] },
      { fieldId: "features", value: "Catering", aliases: ["catering", "food and drinks"] },
      { fieldId: "features", value: "Stage setup", aliases: ["stage setup", "stage set-up", "stage"] },
      { fieldId: "features", value: "Sound and lighting", aliases: ["sound and lighting", "sound system", "lighting", "sound"] },
      { fieldId: "features", value: "Decoration", aliases: ["decoration", "decor"] },
      { fieldId: "features", value: "Photography", aliases: ["photographer", "photography"] },
      { fieldId: "features", value: "Anchor or host", aliases: ["anchor", "emcee", "host"] },
    ],
    labels: {
      pagesAndScope: "Event Scope and Guests",
      features: "Services Needed",
      contentAndAssets: "Materials and Branding Provided",
      designDirection: "Theme and Style",
      deadline: "Event Date",
      technologyAndHosting: "Venue and Logistics",
      definitionOfDone: "Success Criteria",
      supportAndMaintenance: "On-the-day Support",
    },
    questions: {
      projectType: "What kind of event is it, and what is its purpose?",
      pagesAndScope: "How many guests are expected, and how long is the event?",
      features: "Which services do you need (venue, catering, stage, decor, photography)?",
      designDirection: "Is there a theme or style for the event?",
      deadline: "What is the exact event date and time?",
      technologyAndHosting: "Which city or venue, and is it indoor or outdoor?",
      supportAndMaintenance: "Do you need our team on site during the event?",
    },
  },
  {
    id: "consulting",
    label: "Business consulting",
    projectTypeAliases: [
      { value: "Business consulting", aliases: ["business consulting", "business consultant", "consulting services", "business plan", "market research", "go-to-market strategy", "pitch deck", "financial model", "business strategy"] },
    ],
    aliases: [],
    labels: {
      pagesAndScope: "Engagement Scope and Deliverables",
      features: "Questions to Answer",
      contentAndAssets: "Data and Documents Provided",
      designDirection: "Format and Presentation Style",
      technologyAndHosting: "Tools and Working Format",
      supportAndMaintenance: "Follow-up Support",
    },
    questions: {
      projectType: "What business problem should this engagement solve?",
      pagesAndScope: "What should be delivered (report, plan, deck, workshops)?",
      features: "Which key questions must the work answer?",
      contentAndAssets: "Which data or documents can you share?",
    },
  },
  {
    id: "general",
    label: "General project",
    projectTypeAliases: [],
    aliases: [],
    labels: {},
    questions: {},
  },
]);

const DOMAIN_BY_ID = new Map(DOMAINS.map((domain) => [domain.id, domain]));

export const DOMAIN_IDS = Object.freeze(DOMAINS.map((domain) => domain.id));

export function getDomain(id) {
  return DOMAIN_BY_ID.get(id) ?? DOMAIN_BY_ID.get("general");
}

export function getFieldLabel(fieldId, domainId = "website") {
  const domain = getDomain(domainId);
  return domain.labels[fieldId] ?? GENERAL_LABELS[fieldId] ?? fieldId;
}

export function getFieldQuestion(fieldId, domainId = "website") {
  const domain = getDomain(domainId);
  return domain.questions[fieldId] ?? GENERAL_QUESTIONS[fieldId] ?? `Please clarify ${getFieldLabel(fieldId, domainId)}.`;
}

// Project-type values (website ones come from project-details.js) and the
// industry each belongs to.
const WEBSITE_TYPE_VALUES = new Set([
  "E-commerce website", "Landing page", "Portfolio website", "Business website",
  "Restaurant website", "Booking website", "Marketplace", "Web application",
  "SaaS platform", "Web portal", "Website",
]);
const APP_TYPE_VALUES = new Set(["Mobile application", "Desktop application"]);

const DOMAIN_BY_TYPE_VALUE = new Map();
for (const domain of DOMAINS) {
  for (const entry of domain.projectTypeAliases) DOMAIN_BY_TYPE_VALUE.set(entry.value, domain.id);
}

/** Industry of a project-type value; "general" when unknown. */
export function domainForProjectType(value) {
  if (!value) return "general";
  const first = String(value).split(",")[0].trim();
  if (DOMAIN_BY_TYPE_VALUE.has(first)) return DOMAIN_BY_TYPE_VALUE.get(first);
  if (APP_TYPE_VALUES.has(first)) return first === "Mobile application" ? "mobile_app" : "software";
  if (WEBSITE_TYPE_VALUES.has(first)) return "website";
  return "general";
}

// Alias entries for the project-details detector: every industry's
// project-type words plus its extra slot words.
export const DOMAIN_ALIAS_DEFINITIONS = Object.freeze(
  DOMAINS.flatMap((domain) => [
    ...domain.projectTypeAliases.map((entry) => ({ fieldId: "projectType", value: entry.value, aliases: entry.aliases })),
    ...domain.aliases,
  ])
);
