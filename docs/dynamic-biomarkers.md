# Dynamic biomarkers

Biomarker names are now user-entered strings rather than a nine-value enum. Autocomplete now includes the user's 307 suggestions across 21 categories from `packages/shared/src/biomarker-suggestions.ts`. The original nine names retain their established unit checks. Custom examples such as **Uric acid**, **Cystatin C**, or **ALT** can be entered without a code change or database migration. Existing D1 marker/unit columns already store text.

## How it works

- Shared schemas validate names (1–120 characters) and units (1–40 characters), reject control characters, and require finite nonnegative exact values. Names/units are trimmed. Known biomarker names are canonicalized case-insensitively, so `creatinine` still uses Creatinine's unit checks. Arbitrary custom names retain their spelling; synonyms are not automatically merged.
- Known markers retain the existing supported-unit lists. Custom units are validated as bounded labels, not asserted to be medically compatible or converted. Users must verify the exact printed label, specimen and unit.
- Manual lab entry and report review use text inputs with searchable native suggestions and category labels. All provided names are retained; suggestions do not automatically assign units or merge aliases. The history selector includes biomarkers present in the signed-in user's loaded records. Marker suggestions themselves do not create records or expose another user's data.
- The extraction prompt preserves custom labels rather than mapping them into one of the nine common markers. The extraction version is now `bean-report-v1.1.1-dynamic-biomarkers`.
- A custom report biomarker receives a visible `CUSTOM_BIOMARKER` review warning. It can be accepted, but confirmation requires acknowledging warnings. Invalid names, missing units/dates, non-exact qualified values, and incompatible known-marker units remain blocked. Originals and corrections remain separate.
- Confirmation still calls the existing lab service with stable idempotency keys. REST filters and existing agent tools accept dynamic marker names. Histories remain grouped by exact marker and original unit; no cross-unit conversion or automatic diagnosis is introduced.
- No new catalog database, shared cross-user list, endpoint, background job or clinical reference range is introduced. Blank or qualitative results remain outside the exact numeric laboratory record schema.

## Verification

`pnpm test` passes 109 deterministic tests, including custom schema validation, report review/acknowledgment, confirmation, CRUD, original-unit grouping, history filters, ownership and existing agent-tool retrieval. `pnpm test:browser:reports` exercises custom manual entry/editing, the dynamic history selector and custom report review, together with existing PDF authentication and report flows.

This update supersedes V1.1's fixed-biomarker import restriction. Existing report drafts may need to be reopened and accepted again before confirmation; nothing is auto-imported.
