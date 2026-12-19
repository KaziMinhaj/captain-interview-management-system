# Testing and operations

## Automated checks

| Command | What it covers |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests: permission matrix, phone/email matching, status rules, file checks, list parameters |
| `npm run test:e2e` | Playwright flows, permissions, accessibility (needs a **local** database) |
| `npm run test:perf` | 10,000-candidate speed check (needs a **local** database) |

The e2e and perf suites create test users and thousands of rows. They refuse to run unless the database host is
`localhost`, so test accounts with known passwords never reach the shared Neon database.

### Running e2e and perf locally

```powershell
docker compose up -d
$env:DATABASE_URL = "postgresql://ims:ims@localhost:5432/ims?schema=public"
$env:SEED_ADMIN_PASSWORD = "local-only-password-1"
npx prisma migrate deploy
npm run db:seed
npm run e2e:seed
npm run test:e2e
$env:PERF_DATABASE_URL = $env:DATABASE_URL
npm run test:perf
```

## Phase 1 acceptance map (SRS 10.2)

| Requirement | Checked by |
| --- | --- |
| Roles and server-side permissions (NFR-SEC-3, 10.1 Permissions) | `authz.test.ts`, `auth-permissions.spec.ts` |
| Add candidate, one profile per person (FR-CVI-1, FR-CVI-4) | `normalize.test.ts`, `intake-waiting.spec.ts` (duplicate) |
| CV upload and type checks (FR-CAN-2, NFR-SEC-5) | `files.test.ts`, `intake-waiting.spec.ts` (fake PDF) |
| Candidate list, filters, sort, CSV (FR-LST) | `list-params.test.ts`, `list.perf.test.ts` |
| Profile, documents versions, remarks (FR-PRO) | `intake-waiting.spec.ts` (remarks and CV versions) |
| Rejection and waiting-list rules (FR-PIP-3, FR-PRO-5, FR-WAI-1) | `applications.test.ts`, `intake-waiting.spec.ts` |
| Waiting list, follow-up, reactivate (FR-WAI-2..5) | `intake-waiting.spec.ts` |
| Search inside CVs (FR-LST-6) | `intake-waiting.spec.ts` (CV word), `list.perf.test.ts` |
| Audit log append-only (NFR-AUD-1) | DB trigger in migration `0001_init` |
| Accessibility (NFR-ACC-1) | `a11y.spec.ts` (axe, WCAG 2.1 A/AA) |
| List and search under 1 s at 10,000 candidates (NFR-PER-1) | `list.perf.test.ts` |

## Known gaps

- **Malware scanning (NFR-SEC-5)**: uploads are limited by type, size and file signature. A virus-scan service is not connected yet.
- **OCR for scanned CVs (FR-LST-7, Could)**: not built. Scanned and photographed CVs are stored and viewable but not searchable by their content.
- **Google and Microsoft sign-in (FR-ADM-2)**: not built. Email and password only.
- **Candidate list interview-date column and filter**: empty until Phase 2 adds interviews.
- **Interviewer access**: interviewers cannot open candidates until Phase 2 assigns them to interviews.

## Backups and recovery (NFR-AVL-2)

The database is on Neon. Use Neon's point-in-time restore (project Settings, Backup and restore) to recover to any moment in
the retention window. Set the window to at least 30 days. Uploaded CVs live in the private Vercel Blob store and are not
covered by database restores, so export the store periodically if the originals matter.

## Deployments

`vercel deploy --prod` publishes the app. Run `npx prisma migrate deploy` against the production database **before**
deploying code that depends on new columns, and keep migrations additive (add, then later remove) so the old code keeps
working during the switch.
