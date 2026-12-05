/**
 * TrueBrief V1 Feature Lexicon.
 *
 * Aliases map to canonical feature names.
 * Detection only proposes candidates.
 * Evidence verification decides whether they survive.
 */

export const FEATURE_LEXICON = Object.freeze([
  {
    id: "contactForm",
    canonical: "Contact form",
    aliases: ["contact form", "contact us form", "inquiry form"],
  },
  {
    id: "authentication",
    canonical: "User authentication",
    aliases: ["login", "log in", "sign in", "authentication"],
  },
  {
    id: "registration",
    canonical: "User registration",
    aliases: ["register", "registration", "sign up"],
  },
  {
    id: "payment",
    canonical: "Payment integration",
    aliases: ["payment gateway", "online payment", "checkout"],
  },
  {
    id: "search",
    canonical: "Search functionality",
    aliases: ["search bar", "site search", "search functionality"],
  },
  {
    id: "dashboard",
    canonical: "Dashboard",
    aliases: ["dashboard", "admin dashboard", "user dashboard"],
  },
  {
    id: "blog",
    canonical: "Blog",
    aliases: ["blog", "blog section", "articles section"],
  },
  {
    id: "booking",
    canonical: "Booking system",
    aliases: ["booking", "booking system", "appointment scheduling"],
  },
  {
    id: "liveChat",
    canonical: "Live chat",
    aliases: ["live chat", "chat widget", "chat support"],
  },
  {
    id: "notifications",
    canonical: "Notifications",
    aliases: ["notifications", "email notifications", "push notifications"],
  },
  {
    id: "fileUpload",
    canonical: "File upload",
    aliases: ["file upload", "document upload", "upload files"],
  },
  {
    id: "gallery",
    canonical: "Image gallery",
    aliases: ["image gallery", "photo gallery", "gallery"],
  },
  {
    id: "socialLogin",
    canonical: "Social login",
    aliases: ["google login", "facebook login", "social login"],
  },
  {
    id: "userProfile",
    canonical: "User profile",
    aliases: ["user profile", "profile page", "account profile"],
  },
  {
    id: "adminPanel",
    canonical: "Admin panel",
    aliases: ["admin panel", "administration panel", "admin area"],
  },
  {
    id: "analytics",
    canonical: "Analytics",
    aliases: ["analytics", "analytics dashboard", "website analytics"],
  },
  {
    id: "newsletter",
    canonical: "Newsletter subscription",
    aliases: ["newsletter", "newsletter subscription", "email subscription"],
  },
  {
    id: "responsiveDesign",
    canonical: "Responsive design",
    aliases: ["responsive design", "mobile responsive", "mobile-friendly layout"],
  },
]);

export function getFeatureByAlias(alias) {
  const normalized = String(alias).trim().toLowerCase();

  return FEATURE_LEXICON.find((feature) =>
    feature.aliases.some((entry) => entry.toLowerCase() === normalized)
  ) ?? null;
}