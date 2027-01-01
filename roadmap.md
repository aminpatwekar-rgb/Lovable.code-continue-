# Roadmap

## Selected January 1 classroom security findings
- [x] Apply removed-file visibility, transferred invitation, archived quiz, copy-count and comment-clock protections
- [x] Exercise isolated regression tests (12 passed) and compilation; update only selected finding statuses

## Selected December 29 class, submission and profile findings
- [x] Bind quiz incidents, calendar events, attendance and submission files to their actual class or owner
- [x] Protect locked submission files, suspended-account edits, private profile fields and authoritative timestamps
- [x] Keep classmate names available through a name-only lookup; shorten submission links and remove teacher-written text from grade emails
- [x] Complete regression checks (39 tests, compilation, focused helper lint, signed-in leaderboard and unsigned file-request checks passed) and update only selected findings

## Selected December 29 email and onboarding findings
- [x] Verify existing-account email ownership before email-matched roster role or institution changes, including invitation-error recovery
- [x] Run focused regression checks (19 tests passed; compilation passed)
- [x] Preserve intentional Teacher/Student self-selection; dismissal approved

## Eight selected suspension and grading findings
- [x] Block suspended callers from the three selected roster and ownership actions
- [x] Protect announcement, attachment and quiz reads against suspended sessions
- [x] Restrict grading overview to currently taught classes and protect student review status
- [x] Run isolated regression checks and update only the eight selected findings (41 tests, focused lint and compilation passed)

## Selected December 21 security findings
- [x] Close selected rubric self-awards, quiz self-rewards, former co-teacher access, and storage-quota probing (71 focused tests passed); update only the ten selected findings
- [x] Exclude self-review and block privileged quiz self-grading; verify answer-point protections (47 focused tests passed) without changing onboarding or existing scores
- [x] Apply draft visibility, suspension, paid-feature read, self-grading and secure co-teacher code safeguards
- [x] Verify existing-account email ownership before institution administrator appointment
- [x] Exercise the selected safeguards in isolated regression tests (93 tests passed); update only selected finding statuses
- [x] Assignment email wording: use a fixed notice and keep teacher-written labels out of the email subject and body
- [x] Institution administrator appointment no longer sends password-reset emails to existing accounts; preserve self-service recovery and new-account invitations

## Selected December security findings
- [x] Apply enrolled-student point awards, suspension read guards, and class restoration limits
- [x] Validate resource file ownership and actual sizes at registration
- [x] Run isolated database regression tests and verify applied policies (14 passed; no real accounts changed)
- [ ] Complete raw class-resource upload quota enforcement — awaiting approval to replace direct uploads with a controlled upload flow
- [ ] Restrict roster invitation recipients — awaiting approved institution recipient rules to avoid breaking onboarding

- [x] Apply only selected security fixes for account suspension, attendance, reminders, plans, and test payment amount
- [x] Validate selected fixes with focused tests and read-back checks; signed-in UI check blocked by account onboarding
- [x] Lock confirmed Teacher/Student roles against self-service changes while preserving first-time choice and administrator management (live migration; 12 isolated database tests passed)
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

## Navigation and dashboard polish
- [x] Group existing navigation and add restrained, reduced-motion-aware dashboard card entrances
- [x] Verify compilation, loaded dashboard cards, sidebar collapse, desktop/mobile navigation and reduced-motion mode (browser checks passed; focused lint retains one pre-existing any-type warning)
