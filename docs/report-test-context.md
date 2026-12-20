# Test-level context and absent units

Extraction version `bean-report-v1.1.2-test-context` models laboratory tests/panels explicitly. Each test has a document-local ID, name, printed specimen, collection date and source evidence. Measurement rows link to that test using `testId`.

The deterministic `applyTestContext` function fills a missing row specimen/date only from its linked test. Explicit row values take precedence. It does not copy values between unrelated tests, use report-generation dates as collection dates, or infer a specimen from a biomarker name. Missing/unrecognized links stay unresolved; duplicate test IDs fail extraction as ambiguous. Model-provided derived context is discarded and reconstructed by the server.

Resolved test context and original row specimen are retained alongside each row in immutable extraction JSON. This avoids a database migration while retaining the source of inherited context. The review card shows the test header and specimen; users need not enter the same specimen for each biomarker. An Edit specimen control remains available for corrections. Existing reports without test context still work and show the ordinary specimen selector when needed.

## No reported unit

If neither the row nor its explicitly applicable table/header states a unit, extraction returns `originalUnit: null`. The original JSON keeps null. A non-blocking `NO_UNIT_REPORTED` warning asks the user to verify the source; confirmation then stores the exact numeric measurement with `unit: ''` in the existing non-null text column. Blank means **no unit reported**, not a claim that the measurement is clinically dimensionless. No conventional unit, zero, `%`, `1`, or `N/A` is invented.

Manual lab entry can also leave the unit blank. Common-unit suggestions remain available, but are not auto-selected. Histories group the blank-unit records separately from records with explicit units. Charts and result labels display “no unit” instead of null/undefined. Existing incompatible known-unit checks remain active for nonblank units. Ordinary conversational writes still require explicit unit evidence; this change does not make the agent guess omitted units.

Specimens remain mandatory when neither a row nor a linked test supplies them. Missing dates, qualified values such as `<5`, incompatible specimen mappings and invalid numeric values retain their existing safeguards. User review/acceptance and explicit confirmation are unchanged.

## Validation

- Deterministic tests cover shared panel context, mixed serum/urine tests, explicit row overrides, different collection dates, unresolved/duplicate links, ignored spoofed context, blank units and confirmed unitless lab persistence.
- Browser fixtures put the specimen in the test header only. The review flow verifies inherited specimens without a repeated selector, blank-unit corrections and saved no-unit records.
- The live synthetic evaluator resolves test context before measuring fields, matching production behavior. It still scores specimen/date/unit accuracy independently and checks fabricated or omitted measurements.

Old reports can be re-extracted with the new prompt before any measurements have been imported. Reports with confirmed imports remain protected from re-extraction; existing imported measurements are not modified.

Verified on 20 December 2026: all seven live synthetic evaluation documents passed with Gemini 3.5 Flash-Lite. Biomarkers, numeric values, units, dates, specimens and source evidence matched across 21 expected rows; missing fields remained null in 5/5 checks, with no unmatched or omitted rows. This small synthetic corpus is not clinical validation. Test-context inheritance is additionally covered by deterministic mixed-panel tests and the browser fixture.
