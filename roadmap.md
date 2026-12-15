# Roadmap

- [x] Apply only selected security fixes for account suspension, attendance, reminders, plans, and test payment amount
- [x] Validate selected fixes with focused tests and read-back checks; signed-in UI check blocked by account onboarding
- [ ] Resolve teacher eligibility finding — awaiting confirmation whether approval replaces onboarding self-selection
- [ ] Reopen payment webhook finding and require signed requests — finding was ignored prematurely; user must restore it in Security and approve the webhook configuration change

- [x] Set up secure Razorpay test checkout for the future ONYX subscription

- [x] Replace shared ONYX logo and favicon with the uploaded artwork

- [x] Fix verified admin class-announcement RLS mismatch and validate posting permissions

- [ ] Stage 1 checkpoint: stop after announcement attachments and class resources; report schema, buckets, files, typecheck, and build; await approval
- [ ] Stage 2 checkpoint: stop after grade export, student import, and pagination; report and await approval
- [ ] Stage 3 checkpoint: complete calendar, attendance, and rubric grading; report final checklist

- [ ] 1. Announcement file attachments with private storage and RLS
- [ ] 2. Class Resources tab with teacher uploads and member downloads
- [ ] 3. Teacher grade CSV export
- [ ] 4. Teacher bulk student CSV import with secure invite/enrollment handling
- [ ] 5. Role-aware due-date calendar route and navigation
- [ ] 6. Range-based pagination on classes, assignments, and quizzes lists
- [ ] 7. Attendance tracking with teacher marking and student read-only view
- [ ] 8. Rubric authoring and criterion-based grading
- [ ] Apply backend migrations and create storage buckets
- [ ] Verify typecheck, production build, and key browser flows
- [ ] Produce requested file-by-file implementation report

## Public pricing and landing page
- [x] Add approved public pricing and navigation
- [x] Add product workflow previews
- [x] Add Terms, refund information, and Contact pages
- [x] Validate public pages and save changes
