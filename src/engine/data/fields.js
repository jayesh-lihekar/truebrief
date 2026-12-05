/**
 * TrueBrief V1 Requirement Field Registry.
 *
 * Every field must receive exactly one classification:
 * Confirmed, Unclear, Missing, or Conflicting.
 */

export const FIELD_DEFINITIONS = Object.freeze([
  {
    id: "projectType",
    label: "Project Type",
    weight: 7,
    questionTemplate: "What type of project do you need?",
  },
  {
    id: "pagesAndScope",
    label: "Pages and Scope",
    weight: 9,
    questionTemplate: "Which pages and sections are required?",
  },
  {
    id: "features",
    label: "Features",
    weight: 9,
    questionTemplate: "Which specific features must be included?",
  },
  {
    id: "contentAndAssets",
    label: "Content and Assets",
    weight: 8,
    questionTemplate: "Who will provide the content, images, and other assets?",
  },
  {
    id: "designDirection",
    label: "Design Direction",
    weight: 6,
    questionTemplate: "Can you share examples or references for the desired design?",
  },
  {
    id: "deadline",
    label: "Deadline",
    weight: 10,
    questionTemplate: "What is the exact delivery deadline?",
  },
  {
    id: "budget",
    label: "Budget",
    weight: 8,
    questionTemplate: "What is the approved project budget?",
  },
  {
    id: "technologyAndHosting",
    label: "Technology and Hosting",
    weight: 6,
    questionTemplate: "Are there any required technologies or hosting preferences?",
  },
  {
    id: "responsibilities",
    label: "Responsibilities",
    weight: 7,
    questionTemplate: "Who will provide and manage each project resource?",
  },
  {
    id: "definitionOfDone",
    label: "Definition of Done",
    weight: 10,
    questionTemplate: "What conditions will determine that the project is complete?",
  },
  {
    id: "revisionPolicy",
    label: "Revision Policy",
    weight: 5,
    questionTemplate: "How many revision rounds are expected?",
  },
  {
    id: "targetAudience",
    label: "Target Audience",
    weight: 5,
    questionTemplate: "Who is the intended audience?",
  },
  {
    id: "supportAndMaintenance",
    label: "Support and Maintenance",
    weight: 3,
    questionTemplate: "Is ongoing support or maintenance required?",
  },
]);

export function getFieldDefinition(fieldId) {
  return FIELD_DEFINITIONS.find((field) => field.id === fieldId) ?? null;
}

export function getAllFieldIds() {
  return FIELD_DEFINITIONS.map((field) => field.id);
}