# Activate Google Drive sync

Absolver Pocket 1.1 includes Google Drive sync, but it is not active in the public build until a Google OAuth web client ID is configured. Backups and offline editing already work. A Google client secret must never be added to this repository or shared in chat.

## One-time owner setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) with the Google account that will manage Absolver Pocket. Create a project named **Absolver Pocket**.
2. Keep Google Workspace APIs on **Standard Tier**. Google documents that this tier needs no billing account or credit card and never produces Cloud charges. Do not enable a paid trial or Scaled Tier for this feature.
3. Open **APIs & Services → Library**, find **Google Drive API**, and enable it.
4. Open **Google Auth Platform**. Complete the app branding with **Absolver Pocket** and your own support/contact email. Use these public app URLs when requested:
   - Homepage: https://bogorici-ui.github.io/absolver-pocket-offline/
   - Privacy: https://bogorici-ui.github.io/absolver-pocket-offline/privacy.html
5. For an app you may share with other players, choose **External** audience. Start in **Testing** and add the Google email you will use on your PC and phone as a test user. Only listed test users can connect until you move the app to production. Complete any domain or branding checks Google requests before opening sync to everyone. Google also offers Personal mode for a single account, but it cannot later be changed to External; do not choose that if you want other players to use sync.
6. In **Data Access**, add only this scope: `https://www.googleapis.com/auth/drive.appdata`. It grants access to the app's private data folder, not the rest of your Drive.
7. In **Clients**, create an OAuth client of type **Web application**. Name it **Absolver Pocket web**. Add this **Authorized JavaScript origin**, without a path:

   `https://bogorici-ui.github.io`

   The app uses Google's popup token flow; it does not need a redirect URI or a server-side client secret. For development only, you can separately add `http://localhost` and `http://localhost:5173`.
8. Copy only the **Client ID**, ending in `.apps.googleusercontent.com`. Provide that public ID to the person maintaining this app. Do not send the client secret or download-and-share the full credential JSON.

## Apply the configuration

Set `googleClientId` in `lib/google-sync-config.json` to the public client ID. Rebuild with `npm run build`, run `npm run check`, and commit both source and `docs/`. GitHub Pages serves the committed `docs/` output. The client ID is public configuration; no token or secret belongs in the source or output.

After Pages deploys, press **Refresh & update app** on both devices. Use **Saved decks → Sync decks → Connect Google Drive**, choose the same Google account, and allow the app-data permission. Confirm the displayed email, then press **Sync now**. Sync on the PC after saving; sync on the phone to receive those changes. Reverse the order when editing on the phone.

## Behavior and checks

- Sync is manual. It includes saved decks from both editions, deck notes, folders, linked variations and personal guidelines. Save the current draft before syncing.
- Editing remains available offline. Access tokens remain in memory and expire; reconnect when prompted. Permanent background sign-in is not promised by this static app.
- Each deck carries history. Later edits replace earlier ones; concurrent edits are retained as conflict copies. Concurrent guideline notes are combined with a conflict separator. Concurrent folder names and organization changes use a deterministic selection; the deck content remains safe.
- New collection backups carry the same history, so repeated imports are idempotent and stale backups cannot undo newer edits or deletions. **Restore as new copies** deliberately creates new identities for recovery.
- Version-1 backups lack stable identities. Exact-content matches are skipped; different content is added without overwriting on name alone. Independently created/imported copies that already have different identities remain separate. Starting with a shared new-format backup gives both devices the same identities.
- Cloud uploads are immutable snapshots. A device retires only its own older snapshots that are already covered by a confirmed new upload. Minimal deletion records remain to prevent an old offline device from bringing deleted content back. Deleted deck content does not remain as a placeholder in Saved decks.
- Export a backup, then test one deck moving PC → phone and one moving phone → PC. Test a deliberate conflict and confirm that both copies survive. Do this with test decks before relying on cloud sync as your only transfer method.
- Test sign-in in the installed iPhone Home Screen app as well as desktop. If a popup is blocked, allow it or reconnect in a supported browser. Google consent and physical-device behavior have not yet been verified for this release because the client ID is not configured.

Official references: [Google OAuth setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [token flow and expiration](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [private app-data folder](https://developers.google.com/workspace/drive/api/guides/appdata), [usage tiers and no-cost Standard Tier](https://developers.google.com/workspace/guides/quota-usage-tiers), [Google Auth Platform audience modes](https://support.google.com/cloud/answer/15544987).
