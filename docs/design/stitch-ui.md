# Bean UI refresh — Stitch reference

Source: [Bean Kidney Health Tracker](https://stitch.google.com/projects/5665941243737471710).
The reference was inspected through Stitch MCP using read-only project, screen and
HTML export tools. No Stitch project was changed. The supplied key was held in a
short-lived client process and is not saved in application/configuration files.

## Applied design system

- Neutral #F9F9F9 canvas, white surfaces, #E2E2E2 outlines and black primary actions.
- Inter body text, Inter Tight headings and JetBrains Mono supporting quantities.
  Fonts and their OFL licenses are served from src/assets/fonts with system fallback.
- Compact 20px mobile gutters, 8–16px component spacing, rounded bento cards and
  pill controls; 390px reference canvas with responsive behavior down to 320px.
- Bean mascot, kidney contour sign-in artwork and editorial wordmark.
- Floating Ask Bean action with an accessible name matching its visible label.
- The four primary destinations follow the supplied Home/Records/Medicines/Profile
  shell. Existing health Logs history is available from Records and Home.

Home was moved into features/home/HomeScreen.tsx so its new layout uses the existing
record/profile types, saved values and medication schedule API. Fluid progress is
based only on the saved user target; absent data/targets stay explicit. Quantities,
units, unknown urine volumes and medication times retain their existing meaning.

The latest correction uses `stitch-exact.css` after the legacy theme to match the exported screen geometry and typography. It removes the extra top navigation row, boxed medicine cards and expanded identity form from the default screens. The refresh includes page-specific structure as well as shared tokens:

| Screen                  | Composition and behavior                                                                                                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Records                 | Analytics/History tabs, measurement pills, black daily total bars, separate unit/specimen groups, editable chronological history.                                                                                     |
| Documents               | Private upload panel, filename search and document-type filters on the current paginated result, flat file rows and existing extraction states.                                                                       |
| Medicines               | Today/History/Analytics tabs, prescribed schedule cards, explicit dose logging, history filters and counts of recorded taken/missed/skipped doses. Counts are paginated and do not infer adherence or unlogged doses. |
| Profile                 | Direct clinician target, timezone, medical background and document navigation; editable identity fields and a primary save action.                                                                                    |
| Logging                 | Entry-type pills, amount presets, large BP/volume fields and the existing optional lab/event fields. Switching types resets the unsaved form.                                                                         |
| Lab/prescription review | Dedicated full-height review sheets, draft/saved status, source comparison, editable results and unchanged explicit approval/final-save gates.                                                                        |
| Chat                    | Full-height conversation, back navigation, history/new-thread controls, black user bubbles and bottom composer; consent, streaming and replay stay intact.                                                            |
| Knowledge Studio        | Shared typography and neutral tokens across the existing internal panels; reduced Phase 4 functionality remains unchanged.                                                                                            |

Business services, API schemas, consent, draft approval, idempotency and authentication
remain in use. The sign-in button still invokes Firebase; disabled/unconfigured OAuth
remains disabled. Existing medical quantities and missing-data states remain explicit.

The design's nutrition tracking, extra analytics, onboarding wizard and inferred
medical advice are not implemented as part of this visual refresh. Their mock data
is not a source of application records, clinical assessments or medicine instructions.
The reduced Knowledge Studio scope and planning-only Phase 5 are preserved.

## Verification

Run the isolated synthetic browser harness:

    pnpm test:browser:reports tests/browser.mjs tests/daily-chart-browser.mjs tests/agent-browser.mjs tests/stitch-ui-browser.mjs tests/medication-chat-browser.mjs tests/document-review-browser.mjs

The Stitch-specific check seeds real disposable D1 records and verifies the displayed
500 mL total, saved 1,000 mL target, 50% ring, stored BP and local fonts. It captures
sign-in, Home, Records analytics/history, Documents, Medicines today/history/recorded-dose
analytics, Profile, full-height Chat and each logging form at 390px, and checks 320px
overflow. It also seeds a medicine and dose log through the actual local APIs, verifies
the displayed count, and exercises the amount preset and entry-type controls.
Images are written to /tmp/bean-stitch-review. The other scripts exercise real local
logging, daily charts, chat streaming/replay, medication confirmation and source review.
Navigation selectors were updated to the visible Ask Bean label; functional assertions
were retained. Use pnpm test, pnpm typecheck, pnpm lint and pnpm build for regressions.

The older reports-browser/medical-browser scripts have pre-existing Records navigation
expectation mismatches recorded in the Phase 4 notes; the dedicated document-review
workflow covers the current source/edit/approve/save interface.

No remote deployment, paid resource, automatic synchronization or reindexing occurs.

## Local rollback

This is a frontend-only visual change: no database migration, synchronization or remote
resource is required. Restore the pre-refresh frontend files from your own checkpoint
(or revert a dedicated UI commit after creating one), remove the stitch-theme import
and HomeScreen import/use together, and restore the matching browser navigation
selectors. Do not use a repository-wide reset: the workspace contains unrelated work.
Fonts are bundled locally and require no runtime font-service request.

Final page-pass verification: 355 deterministic tests passed; 44 opt-in/live tests
were skipped. All six browser scripts listed above passed with the four-tab shell,
full-height chat, direct profile editing, document search/type filtering, explicit
lab/prescription approval, amount presets and recorded-dose analytics. Screenshots
were inspected locally, including populated documents and review sheets. Typechecking,
ESLint, production build, changed-file formatting and diff whitespace checks passed.
Build warnings concern existing dependency annotations and bundle size.

Latest direct-layout pass: typechecking, ESLint and production build passed. Local Chrome checks cover the updated 390px/320px screens, medicine confirmation and document review. Mock sodium targets, clinician verification and medical advice are not substituted for saved data.

## Medicines Analytics correction

The dedicated Stitch screen `node_3664404772847420405` was read through MCP. The
old three-counter log overview is replaced by its timeframe underline tabs,
percentage figure, selectable 7-day strip / 30-day calendar / 90-day dot matrix,
Bean pattern section, filterable medicine rows and refill/supply section. Fonts,
colors, geometry and spacing are scoped in `features/medical/medicine-analytics.css`.

All pages of the existing medication and dose-log APIs are read for the selected
range, using the saved profile timezone. Percentages mean taken / explicitly recorded
dose decisions; absent logs stay unknown. No prescribed adherence denominator,
AI clinical correlation, refill count or supply balance is invented. The Bean action
opens the existing chat; no provider call occurs automatically. Custom ranges support
up to 366 days. The reference's mock PDF export and unrecorded supply values remain
unavailable rather than producing fake saved documents.

Focused local verification:

    pnpm test:browser:reports tests/medicine-analytics-browser.mjs tests/stitch-ui-browser.mjs tests/medication-chat-browser.mjs

The analytics test uses 102 real disposable dose logs and verifies pagination,
recorded-dose percentages, unknown/missed day states, medicine filters, 7/30/90/custom
ranges, invalid-range handling, retry, chat navigation and 320px layout. Screenshots:
`/tmp/bean-stitch-review/medicine-analytics.png` and `medicine-analytics-populated.png`.
Typechecking, lint and the production build pass. No backend schema or pipeline changed.
