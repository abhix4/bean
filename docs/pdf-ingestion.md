# PDF authentication and ingestion

The installed upstream `pdf-lib@1.17.1` cannot decrypt documents. Its `ignoreEncryption` option only suppresses an error; it does not authenticate or decrypt. Keeping that option would send unusable content onward. Report validation now uses the compatible `@cantoo/pdf-lib@2.11.1` fork, retaining the PDF document, object traversal, page validation and serialization APIs. The original library remains available for synthetic fixture generation and independent verification of exported processing copies.

References: [upstream encryption limitation](https://github.com/Hopding/pdf-lib#encryption-handling), [fork password loading](https://github.com/cantoo-scribe/pdf-lib#encryption-handling).

## Request lifecycle

1. Signature, MIME and size validation run as before.
2. `pdf-opening.ts` structurally reads the original security dictionary with the parser. This step does not use document content as extracted text. Reading the original dictionary is necessary because the fork removes the encryption trailer after successful authentication.
3. The actual document loader first authenticates with `password: ''`. A supplied password is tried only if the empty password fails authentication. There is no guessing or password recovery.
4. After authentication, the original `/P` permissions must permit general copying/extraction of text and graphics (bit 5). Accessibility-only permission is insufficient for this AI import. Restrictions are enforced conservatively even if an owner password was supplied.
5. The existing page limit, active-content rejection and geometry checks run on the authenticated document. No `ignoreEncryption: true` is used.
6. Upload stores the original encrypted bytes in private R2. Hashes and stored sizes always refer to that original. Passwords are never written to D1, R2, conversations, logs, response DTOs or provider prompts.
7. Extraction authenticates again and creates an ephemeral PDF processing copy in Worker memory. Only this copy is passed into the existing Gemini multimodal extractor; the original R2 object is unchanged. Structured extraction, deterministic validation, human review and final lab confirmation are unchanged.

Passwords are request-local strings. Browser password inputs are cleared after each attempted operation and are not saved in browser storage. JavaScript cannot guarantee immediate zeroization of garbage-collected strings; the application drops references rather than claiming secure memory wiping.

## API and UI

`POST /api/reports` accepts an optional multipart `password` field, alongside `file` and `dataClass`.

`POST /api/reports/:id/extract` accepts:

```json
{ "consent": true, "password": "the supplied PDF opening password" }
```

Omit `password` initially. Both routes limit it to 1024 characters, reject extra fields, and retain existing authentication, ownership, body limits and private caching. Production requests must use HTTPS. Passwords do not belong in query parameters or URLs.

Records → Reports initially attempts the operation without asking for a password. It displays a password field only after the server returns a password-authentication error. An upload password must be entered again for a later extraction because it is not stored. Preview/download still serves the encrypted original; browser PDF viewers may independently ask for its password.

| Code                         | HTTP | Meaning                                                              |
| ---------------------------- | ---- | -------------------------------------------------------------------- |
| `PDF_PASSWORD_REQUIRED`      | 422  | Empty user password did not authenticate; supply an opening password |
| `PDF_PASSWORD_INCORRECT`     | 422  | Supplied password did not authenticate                               |
| `PDF_EXTRACTION_RESTRICTED`  | 403  | Authenticated document does not permit extraction                    |
| `CORRUPT_PDF`                | 422  | Invalid/truncated PDF or malformed security metadata                 |
| `PDF_UNSUPPORTED_ENCRYPTION` | 422  | Parser does not support the declared encryption method/filter        |

Raw parser exceptions are never returned. Failed extraction attempts retain a safe error code and use the existing retry lifecycle and extraction quota. Unusual or malformed encryption that cannot be classified reliably fails closed as a parsing error. No external PDF service, binary subprocess, WASM runtime or Workers Node compatibility flag is introduced.

## Verification

The synthetic PDF suite covers unencrypted documents, owner-protected empty user passwords, required passwords, correct/incorrect supplied passwords, denied extraction permissions, unsupported encryption and corruption. It verifies that the transient export contains decrypted content using the independent original parser.

A D1/R2 integration test verifies byte-for-byte retention of the encrypted original, authentication again during extraction, decrypted input reaching the extractor, no retained password metadata and no automatic lab insert. Browser tests exercise the actual `workerd` runtime with encrypted fixtures, permission denial and the password UI, alongside existing report/agent flows.

```bash
pnpm test
pnpm test:browser:reports
pnpm typecheck
pnpm lint
pnpm format:check
pnpm build
pnpm --filter @kidney/api exec wrangler deploy --dry-run --outdir /tmp/bean-pdf-worker
```

No database migration is required. AES-256 synthetic fixtures are generated through the established library's standard encryption API; no cryptographic algorithms are implemented in application code. Existing report processing limits still apply. Large encrypted reports incur additional parsing/serialization work and require production CPU/memory budget monitoring.
