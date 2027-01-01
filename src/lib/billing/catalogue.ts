// Display catalogue aligned with the approved five-tier database migration.
export type FeatureDetail = { title: string; description: string };
export const catalogueLimits = {
  spark: { storageBytes: 524288000, studentsPerClass: 30, questionBankTotal: 50 },
  core: { storageBytes: 1073741824, studentsPerClass: 60, questionBankTotal: 200 },
  orbit: { storageBytes: 10737418240, studentsPerClass: 100, questionBankTotal: -1 },
} as const;

function storageLabel(bytes: number) {
  return bytes < 1073741824 ? `${bytes / 1048576} MB storage` : `${bytes / 1073741824} GB storage`;
}
export type Plan = {
  code: string;
  name: string;
  price: number | null;
  description: string;
  classes: string;
  students: string;
  storage: string;
  ai: string;
  features: string[];
  details: FeatureDetail[];
  featured?: boolean;
};

export const plans: Plan[] = [
  {
    code: "spark",
    name: "SPARK",
    price: 0,
    description: "Free starter plan for one class",
    classes: "1 class",
    students: `${catalogueLimits.spark.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.spark.storageBytes),
    ai: "30 AI credits/month",
    features: [
      "Paste-locked assignments",
      "Unlimited manual assignments",
      "Unlimited manual quizzes",
      "Core submissions, grading and feedback",
      "Resources, announcements and discussions",
    ],
    details: [
      {
        title: "1 class · 30 students",
        description: "Run one classroom with up to 30 students in that class.",
      },
      {
        title: "500 MB cloud storage",
        description:
          "Store supported class materials and submissions within the plan's displayed storage allowance.",
      },
      {
        title: "30 AI credits/month",
        description: "Quiz generation costs 1 credit per generated question. Unused SPARK credits do not roll over.",
      },
      {
        title: "Unlimited manual assignments",
        description: "Create assignments manually without a plan-based count limit.",
      },
      {
        title: "Unlimited manual quizzes",
        description:
          "Build quizzes yourself without a plan-based limit on the number of quizzes or manual questions.",
      },
      {
        title: "Submissions, grading and feedback",
        description: "Collect student work, review submissions, award marks and provide feedback.",
      },
      {
        title: "Resources",
        description: "Share learning materials and reference files with the class.",
      },
      { title: "Announcements", description: "Post important class updates for students." },
      {
        title: "Discussions",
        description: "Give students and educators a place for class-related discussion.",
      },
    ],
  },
  {
    code: "core",
    name: "CORE",
    price: 499,
    description: "For one teacher running a few classes",
    classes: "3 classes",
    students: `${catalogueLimits.core.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.core.storageBytes),
    ai: "150 AI credits/month",
    features: [
      "Everything in SPARK",
      "More classroom capacity and storage",
      "Expanded AI quiz generation",
    ],
    details: [
      {
        title: "3 classes · 60 students/class",
        description: "Manage up to three classes, each with capacity for up to 60 students.",
      },
      {
        title: "1 GB cloud storage",
        description: "1 GB for class resources and student submissions.",
      },
      {
        title: "150 AI credits/month",
        description: "Quiz questions cost 1 credit each; rubric generation and AI writing checks cost 2 credits each; handwriting transcription costs 3 credits. Re-viewing saved transcriptions is free. Unused CORE credits do not roll over.",
      },
      {
        title: "Everything in SPARK",
        description:
          "Includes core submissions, grading and feedback, resources, announcements and discussions.",
      },
      {
        title: "Designed for one faculty",
        description:
          "More room for an educator managing multiple classes and regular course activities.",
      },
    ],
  },
  {
    code: "orbit",
    name: "ORBIT",
    price: 2499,
    description: "For larger teams, departments, and quiz lockdown",
    classes: "10 classes",
    students: `${catalogueLimits.orbit.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.orbit.storageBytes),
    ai: "900 AI credits/month · up to 300 rollover credits",
    features: [
      "Everything in CORE",
      "Advanced grading and rubric grading",
      "Attendance and classroom management tools",
      "Quiz controls and quiz lockdown",
      "Advanced analytics, progress reports and CSV import",
      "Institution workspace: join links, departments and classes",
      "AI-writing check: a signal for the teacher, not proof",
      "AI costs: quiz questions 1 credit, rubrics and AI writing checks 2 credits, handwriting 3 credits",
      "Shared AI credit pool for approved co-teachers",
    ],
    featured: true,
    details: [
      {
        title: "10 classes · 100 students/class",
        description: "Manage multiple cohorts with capacity for up to 100 students in each class.",
      },
      {
        title: "10 GB cloud storage",
        description: "10 GB for course resources, assignment attachments, and student submissions.",
      },
      {
        title: "900 AI credits/month · up to 300 rollover credits",
        description: "Quiz questions cost 1 credit each; rubric generation and AI writing checks cost 2 credits each; handwriting transcription costs 3 credits. Re-viewing saved transcriptions is free. No more than 300 unused credits roll over.",
      },
      {
        title: "Shared co-teacher AI credit pool",
        description: "Approved co-teachers in ORBIT classes draw from the class owner’s shared monthly AI credit pool. The owner can still set optional per-co-teacher monthly spending caps.",
      },
      {
        title: "Advanced grading and rubrics",
        description: "Grade submissions against your own rubric criteria.",
      },
      {
        title: "Attendance and classroom management",
        description: "Take attendance and manage daily class tasks.",
      },
      {
        title: "Quiz controls",
        description:
          "Access expanded quiz settings and assessment controls where supported in ONYX.",
      },
      {
        title: "Quiz lockdown",
        description: "Use quiz lockdown controls where supported in ONYX.",
      },
      {
        title: "Advanced analytics and progress reports",
        description: "View class analytics and generate progress reports for students and classes.",
      },
      {
        title: "CSV import",
        description: "Import students and other data in bulk from CSV files.",
      },
      {
        title: "Institution workspace",
        description:
          "Run ONYX for a school or college: separate join links for teachers and students, departments, and classes. Members get access at the institution's plan level.",
      },
      {
        title: "AI check on chosen submissions",
        description:
          "Select the submissions you want to look at and run an AI check on them. It never runs automatically or in bulk.",
      },
      {
        title: "Everything in CORE",
        description:
          "Includes the CORE plan's resources, announcements, discussions, submissions, grading and unlimited manual assignments and quizzes.",
      },
    ],
  },
];

export const apexDetails: FeatureDetail[] = [
  {
    title: "2,000 AI credits/month default",
    description: "APEX includes a default allowance of 2,000 AI credits per month; the final institutional agreement can define the deployment scope.",
  },
  {
    title: "Institution-wide deployment",
    description:
      "Plan an ONYX rollout for an entire institution or multiple departments, with custom class capacity based on institutional requirements.",
  },
  {
    title: "Custom branding and domain",
    description: "Discuss a branded experience and custom domain for your institution.",
  },
  {
    title: "Institutional onboarding and oversight",
    description: "Coordinate setup and onboarding around the institution's workflows.",
  },
  {
    title: "Tailored integrations and support",
    description: "Scope integrations and support to suit institutional requirements.",
  },
  {
    title: "Custom proposal",
    description: "Pricing and scope are agreed based on institution size and requirements.",
  },
];
