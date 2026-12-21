# ONYX

**Online Network for Yielding Xcellence**

ONYX is a handwriting-first academic workflow platform for schools, colleges and educational institutions. It brings classroom organisation, assignment submission, teacher review, quizzes, attendance, progress tracking and institution-level administration into one workspace.

The product is designed around a simple outcome: **students should be able to submit their work easily and receive meaningful feedback from their teachers.**

## What ONYX brings together

### Assignments and submissions
- Teachers can organise work by class and create assignments with instructions, due dates, marks and supporting materials.
- Students can submit handwritten work through supported image and document uploads, or use the available typed-writing workflow.
- Submission states cover the assignment lifecycle, including not started, in progress, submitted, late, reviewed, returned and completed.
- Teachers can review student work, award marks and provide feedback.
- Class and assignment access is scoped to the user's current role and class membership.

### Classroom workspace
- Teachers can create and manage classes, sections and class membership.
- Students can join classes using join codes or institution-managed onboarding flows.
- Class areas support academic communication and shared learning materials, including resources and announcements.
- Class rosters support student identifiers such as roll numbers and institution-specific registration numbers.
- CSV-based student import is available in supported class workflows, with validation and plan-based capacity checks.

### Quizzes and question banks
- The app includes quiz creation, editing, student quiz-taking and quiz analytics workflows.
- Teachers can organise reusable questions in question banks.
- Quiz attempts and assessment results contribute to student and class progress views.
- AI-assisted quiz question generation is represented in the plan catalogue; availability and monthly limits depend on the active plan and configured AI service.

### Grading and academic feedback
- Dedicated grading workspaces support reviewing assignment and quiz work.
- Bulk grading and rubric-related workflows are included in the application.
- Progress and reporting views distinguish submitted, graded and released work so students only see marks when they are ready to be released.
- The goal is to make feedback understandable and actionable, rather than treating grading as a final score alone.

### Attendance, calendar and progress
- Attendance supports Present, Absent, Late and Excused states.
- Calendar and dashboard views help users follow deadlines and academic activity.
- Student progress views bring together assignment and quiz activity, completion, scores and trends.
- Teacher and institution reporting provides broader visibility into class activity and assessment outcomes.

### Institution and platform administration
- Institution workspaces organise departments, classes, teachers and students.
- Institution administrators are scoped to their assigned institution and can view institution-level rosters and activity insights.
- Platform administrators have separate tools for platform-wide administration and institution management.
- Administrative roles are privileged roles; they are not ordinary self-service sign-up choices.

### Plans and billing
- ONYX uses a central plan catalogue for features, capacity limits and storage allowances.
- Plan entitlements and usage limits are checked by trusted server/database logic, not only by frontend display.
- Razorpay payment-order creation and payment-signature verification are handled on the server.
- Public pricing displays and authenticated plan details are intended to use the same catalogue.

## User roles

| Role | Main workspace |
|---|---|
| **Student** | Classes, assignments, submissions, quizzes, attendance and personal progress |
| **Teacher** | Classes, assignments, submissions, grading, rubrics, question banks, quizzes and class insights |
| **Institution admin** | Institution roster, departments, classes and institution-level activity |
| **Platform admin** | Platform-wide administration and institution management |

Access is enforced through authenticated server operations and database permissions. Hiding a button in the interface is not treated as an authorization boundary.

## Technology

| Area | Technology |
|---|---|
| Application framework | TanStack Start |
| UI | React 19, TypeScript, Tailwind CSS |
| Build and development | Vite |
| Routing and data workflows | TanStack Router, TanStack Query |
| Backend services | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| File storage | Supabase Storage with private-file access patterns |
| Charts and analytics | Recharts |
| Motion | Framer Motion |
| Mathematical content | KaTeX and Tiptap mathematics extensions |
| Payments | Razorpay server integration |
| Database change history | SQL migrations in `drizzle/migrations` |

The project is a TanStack Start application. It does not use Next.js or TanStack Router as a standalone replacement for the application framework.

## Security and data principles

Security and tenant separation are part of the application design:

- Database access is protected with Row Level Security and role/scope checks.
- Server functions verify the authenticated user and their permissions before privileged operations.
- Institution administrators are restricted to their assigned institution; platform administrators have separate platform-wide permissions.
- Student access is limited to the student's own records and the classes they belong to, subject to the relevant workflow.
- Upload validation and quota enforcement use stored object information and server/database checks rather than trusting client-provided file-size values.
- Private files should be accessed through authorised flows and signed URLs, not unrestricted public links.
- Payment secrets and service-role credentials must remain server-side.
- Never commit real credentials, API keys, access tokens or production secrets.

ONYX follows a real-data approach: dashboards should reflect actual database records. Empty states are valid; fake users, fabricated submissions and seeded activity must not be added to make the product look populated.

## Local development

### Requirements
- Node.js (use a current version compatible with the project toolchain)
- npm
- Access to the ONYX Supabase project or a separate development Supabase project

### Setup

```bash
git clone https://github.com/aminpatwekar-rgb/Lovable.code-continue-.git
cd Lovable.code-continue-
npm install
```

Create a local `.env` file using `.env.example` as the reference, then configure the required environment values for your development environment. Do not copy production secrets into a public issue, pull request or commit.

Start the development server:

```bash
npm run dev
```

The local Vite server is configured to listen on port `3000`.

### Available scripts

```bash
npm run dev       # Start the development server
npm run build     # Create a production build
npm run build:dev # Create a development-mode build
npm run preview   # Preview a production build
npm run lint      # Run ESLint
npm run format    # Format the project with Prettier
```

## Repository layout

- `src/routes/` — public pages, authenticated application pages and API routes.
- `src/components/` — shared interface components.
- `src/lib/` — application logic, server functions, analytics, attendance, billing and shared utilities.
- `src/integrations/supabase/` — Supabase client and server integration.
- `drizzle/migrations/` — database migrations and schema changes.
- `.env.example` — names of environment variables expected by the application; it contains placeholders, not production credentials.

## Current development status

ONYX is an actively evolving product. The repository contains implemented application areas for assignments, submissions, grading, quizzes, question banks, attendance, calendars, progress and reporting, institution administration, and plan/billing workflows.

Not every feature shown in the product roadmap or plan catalogue should be assumed to be enabled in every deployment. Some AI capabilities and third-party integrations depend on external service configuration, account access, plan entitlements and environment variables. Check the relevant route, server function and database migration before treating a capability as production-ready.

When extending the product:
1. Preserve existing role and institution boundaries.
2. Enforce important rules in server/database logic, not only in the UI.
3. Keep plan displays aligned with server-enforced entitlements.
4. Use real application data and keep empty states honest.
5. Avoid unrelated rewrites of working workflows.
6. Add or update migrations and regression tests when changing security-sensitive behaviour.

## Project

- **Product:** ONYX — Online Network for Yielding Xcellence
- **Repository:** [aminpatwekar-rgb/Lovable.code-continue-](https://github.com/aminpatwekar-rgb/Lovable.code-continue-)
