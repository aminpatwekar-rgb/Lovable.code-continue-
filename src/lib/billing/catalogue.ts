// Display catalogue aligned with the approved five-tier database migration.
export type FeatureDetail = { title: string; description: string };
export const catalogueLimits = {
  spark: { storageBytes: 524288000, studentsPerClass: 30, questionBankTotal: 50 },
  core: { storageBytes: 1073741824, studentsPerClass: 60, questionBankTotal: 200 },
  orbit: { storageBytes: 10737418240, studentsPerClass: 100, questionBankTotal: -1 },
  nexus: { storageBytes: 32212254720, studentsPerClass: 100, questionBankTotal: -1 },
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
    description: "Zero-Friction Sandbox & Pilot Cohort",
    classes: "1 class",
    students: `${catalogueLimits.spark.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.spark.storageBytes),
    ai: "10 AI quiz questions/month",
    features: [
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
        title: "10 AI quiz questions/month",
        description: "Use AI-assisted quiz generation for up to 10 generated questions each month.",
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
    description: "Single-Faculty Classroom Utility",
    classes: "3 classes",
    students: `${catalogueLimits.core.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.core.storageBytes),
    ai: "50 AI quiz questions/month",
    features: [
      "Everything in SPARK",
      "Unlimited assignments and manual quizzes",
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
        description: "A larger storage allowance for class resources and submitted work.",
      },
      {
        title: "50 AI quiz questions/month",
        description: "Generate up to 50 quiz questions with AI each month.",
      },
      {
        title: "Everything in SPARK",
        description:
          "Includes core submissions, grading and feedback, resources, announcements and discussions.",
      },
      {
        title: "Unlimited assignments and manual quizzes",
        description:
          "Assignment creation and manually authored quizzes remain unlimited; manual quiz questions are not capped by this plan.",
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
    description: "Multi-Cohort Powerhouse & Proctoring",
    classes: "10 classes",
    students: `${catalogueLimits.orbit.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.orbit.storageBytes),
    ai: "200 AI quiz questions/month",
    features: [
      "Everything in CORE",
      "Advanced grading and rubric grading",
      "Attendance and classroom management tools",
      "Quiz controls and proctoring features",
      "Advanced analytics, progress reports and CSV import",
    ],
    featured: true,
    details: [
      {
        title: "10 classes · 100 students/class",
        description: "Manage multiple cohorts with capacity for up to 100 students in each class.",
      },
      {
        title: "10 GB cloud storage",
        description:
          "More space for course resources, assignment attachments and student submissions.",
      },
      {
        title: "200 AI quiz questions/month",
        description: "Generate up to 200 quiz questions with AI each month.",
      },
      {
        title: "Advanced grading and rubrics",
        description:
          "Use rubric-oriented grading workflows to assess work against defined criteria.",
      },
      {
        title: "Attendance and classroom management",
        description: "Organise class attendance and day-to-day classroom activities.",
      },
      {
        title: "Quiz controls",
        description:
          "Access expanded quiz settings and assessment controls where supported in ONYX.",
      },
      {
        title: "Proctoring features",
        description: "Access the plan's proctoring-oriented quiz controls where supported in ONYX.",
      },
      {
        title: "Advanced analytics and progress reports",
        description:
          "Track class performance with deeper analytics and generate progress reports for students and classes.",
      },
      {
        title: "CSV import",
        description: "Bring in students and other data in bulk from CSV files.",
      },
      {
        title: "Everything in CORE",
        description:
          "Includes the CORE plan's resources, announcements, discussions, submissions, grading and unlimited manual assignments and quizzes.",
      },
    ],
  },
  {
    code: "nexus",
    name: "NEXUS",
    price: 9999,
    description: "Departmental Federation & Oversight",
    classes: "30 classes",
    students: `${catalogueLimits.nexus.studentsPerClass} students/class`,
    storage: storageLabel(catalogueLimits.nexus.storageBytes),
    ai: "1,000 AI quiz questions/month",
    features: [
      "Everything in ORBIT",
      "Department-level oversight and analytics",
      "Expanded multi-cohort administration",
      "Priority support for larger deployments",
    ],
    details: [
      {
        title: "30 classes · 100 students/class",
        description:
          "Support a larger multi-class deployment with up to 100 students in each class.",
      },
      {
        title: "30 GB cloud storage",
        description: "A larger storage allowance for materials and submitted work across classes.",
      },
      {
        title: "1,000 AI quiz questions/month",
        description: "Generate up to 1,000 quiz questions with AI each month.",
      },
      {
        title: "Department-level oversight and analytics",
        description:
          "Designed for wider oversight of teaching activity and performance across cohorts.",
      },
      {
        title: "Expanded administration",
        description: "Coordinate a larger multi-cohort setup with broader administrative needs.",
      },
      {
        title: "Priority support",
        description: "Includes priority support positioning for larger deployments.",
      },
      {
        title: "Everything in ORBIT",
        description:
          "Includes ORBIT's advanced grading, rubrics, attendance and quiz controls, along with CORE and SPARK features.",
      },
    ],
  },
];

export const apexDetails: FeatureDetail[] = [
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
