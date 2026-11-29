# Validation record — 1.1.0

Updated November 29, 2026 (Pacific time). The exact generated release hash is recorded in `docs/app-version.json`.

- Production build and TypeScript checks passed.
- Local storage checks passed for both editions, save/edit/delete/reload, folders, linked variations, rich guideline backups, legacy imports, rollback, and repository-subpath links/artwork. These tests forbid network requests.
- Sync checks passed with two isolated device stores and a simulated Drive: stable identities, two-way updates, stale and repeated imports, concurrent edits, conflict-copy deletion, edit-versus-delete recovery, combined guideline notes, folder/variation retention, unsaved draft protection, explicit restore copies, quota rollback, interrupted uploads/downloads, account-change guard, immutable concurrent uploads, snapshot retirement, edits made during upload, pagination, scoped multipart upload and expired-token responses.
- Offline service-worker checks passed for 245 packaged resources at a domain root and two repository paths, both editions, artwork, fresh offline launches, interrupted-download recovery, integrity checks and safe cache updates. External Google requests are not cached by the worker.
- The bundle contains optional Google Identity Services and Drive integration. There are no original ChatGPT-hosted collection or login endpoints, tokens, secrets, or user decks in the published output.
- The existing separate Sites project is unchanged. This release updates the GitHub Pages edition.

## Remaining checks

Google Cloud Console could not be accessed from the current browser, and no Google OAuth client is configured. The UI accurately shows setup pending. Automated tests use simulated accounts and Drive responses; real Google consent and an end-to-end transfer between a physical PC and phone remain unverified. Follow `GOOGLE_SYNC_SETUP.md`, activate the public client ID, then perform those checks. Physical iPhone installation and airplane-mode behavior also need a device check.
