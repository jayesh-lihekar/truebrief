/**
 * TrueBrief V1 Requirement Field Registry.
 *
 * Every field must receive exactly one classification:
 * Confirmed, Unclear, Missing, or Conflicting.
 *
 * multiValue: true means several different values may all be true at once
 * (for example several pages); they are listed together, never conflicting.
 */

export const FIELD_DEFINITIONS = Object.freeze([
  {
    id: "projectType",
    multiValue: false,
    label: "Project Type",
    weight: 7,
    questionTemplate: "What type of project do you need?",
  },
  {
    id: "pagesAndScope",
    multiValue: true,
    label: "Pages and Scope",
    weight: 9,
    questionTemplate: "Which pages and sections are required?",
  },
  {
    id: "features",
    multiValue: true,
    label: "Features",
    weight: 9,
    questionTemplate: "Which specific features must be included?",
  },
  {
    id: "contentAndAssets",
    multiValue: true,
    label: "Content and Assets",
    weight: 8,
    questionTemplate: "Who will provide the content, images, and other assets?",
  },
  {
    id: "designDirection",
    multiValue: true,
    label: "Design Direction",
    weight: 6,
    questionTemplate: "Can you share examples or references for the desired design?",
  },
  {
    id: "deadline",
    multiValue: false,
    label: "Deadline",
    weight: 10,
    questionTemplate: "What is the exact delivery deadline?",
  },
  {
    id: "budget",
    multiValue: false,
    label: "Budget",
    weight: 8,
    questionTemplate: "What is the approved project budget?",
  },
  {
    id: "technologyAndHosting",
    multiValue: true,
    label: "Technology and Hosting",
    weight: 6,
    questionTemplate: "Are there any required technologies or hosting preferences?",
  },
  {
    id: "responsibilities",
    multiValue: true,
    label: "Responsibilities",
    weight: 7,
    questionTemplate: "Who will provide and manage each project resource?",
  },
  {
    id: "definitionOfDone",
    multiValue: false,
    label: "Definition of Done",
    weight: 10,
    questionTemplate: "What conditions will determine that the project is complete?",
  },
  {
    id: "revisionPolicy",
    multiValue: false,
    label: "Revision Policy",
    weight: 5,
    questionTemplate: "How many revision rounds are expected?",
  },
  {
    id: "targetAudience",
    multiValue: false,
    label: "Target Audience",
    weight: 5,
    questionTemplate: "Who is the intended audience?",
  },
  {
    id: "supportAndMaintenance",
    multiValue: false,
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