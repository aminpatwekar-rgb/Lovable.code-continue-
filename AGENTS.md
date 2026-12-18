<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Razorpay checkout uses authenticated TanStack server functions and direct HTTP calls; the secret key must remain server-only because order creation and signature verification are trust boundaries.
- Route failures use a shared page error boundary with document reload for missing modules, because retrying a cached failed import cannot recover an outdated deployment chunk.
- Class-resource reads and class creation require the caller-active database predicate, because suspension leaves roles and memberships in place.
- Assignment notice text filtering applies only to teacher-written title and class labels, because unrelated email metadata must remain unchanged.
- Public pricing and authenticated pricing share a client-safe display catalogue to avoid divergent prices and allowances; it never replaces server-side entitlement enforcement.
- Public information pages use a shared layout, footer and per-page metadata helper so navigation and social titles remain consistent.
- Suspension read guards must be restrictive where FOR ALL policies also grant reads, so permissive policies cannot bypass suspension.
- Class-resource registration derives sizes and ownership from stored objects, never caller-provided size metadata.
- Database security regression fixtures run only in an explicitly opted-in disposable localhost database, never in Lovable Cloud.
- Confirmed onboarding roles are protected by a database trigger because self-service profile edits must never reopen Teacher/Student selection; first-time confirmation and administrator-managed changes remain allowed.
- Leaderboard point inserts never allow self-awards, admins included, because the ledger drives public rankings.
- Assignment-attachment uploads are quota-checked at the storage policy against the real object size, never the client-claimed size_bytes.
- Assignment and submission ownership comes from current class teacher status; creator-only access remains for platform admins only, so removed co-teachers lose it.
- Co-teacher requests share the failed-code rate limit, daily request cap, pending-queue cap and institution scope.
