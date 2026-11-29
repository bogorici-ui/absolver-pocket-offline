# Absolver Pocket Offline — start here

This is the offline-capable edition of Absolver Pocket for Coovlen, with optional private Google Drive sync. It includes editable source code and a ready-built `docs/` folder. You do not need Node.js, Xcode, an Apple Developer membership, or a paid GitHub plan for the setup below.

The iPhone version is a **Home Screen web app (PWA)**, not a signed `.ipa` or an App Store app. GitHub Pages supplies the installation/update files. Once the installed app says **Ready offline**, deck building and saving work without internet. Opening the ZIP directly in the iPhone Files app will not install it.

## What is included

- Standard and Plus builders, move data and pictures, filters, notes, folders, and linked variations.
- Local saves and version-2 JSON backups that merge matching decks without repeatedly duplicating them.
- Conflict copies, deletion history, and explicit restore-as-new-copies recovery.
- Optional Google Drive sync, pending the one-time owner configuration below.
- Personal guidelines stored on the device.
- Offline installation and an app update button.
- Original credits and source license notices.

Offline editing does not require an account. Google Drive sync is implemented but **not active until its Google client ID is configured**; see [GOOGLE_SYNC_SETUP.md](GOOGLE_SYNC_SETUP.md). Once activated, connect the same Google account and press Sync now on each device to send and receive saved changes. App updates remain separate from deck sync. No personal decks or account credentials are included in this repository.

Your existing live synced app has not been replaced. This package is a snapshot of that program's source (Site version 88, source commit `2dcad76c5bb65378a1a7160d5a9c8a80245699d7`), adapted for offline use and optional Google Drive sync. Future changes to the original app do not automatically appear here.

## 1. Put the program on GitHub — use your PC

1. Download and extract this ZIP on your Windows PC. Open the extracted folder containing this README, `package.json`, and `docs`.
2. Create a free account at https://github.com if you do not already have one.
3. Install GitHub Desktop from https://desktop.github.com/ and sign in.
4. In GitHub Desktop choose **File → New repository**, or **Create a New Repository on your Hard Drive** on the welcome screen.
5. Name it **absolver-pocket-offline**. Leave the default local path or choose a folder you can find. You can initialize with a README; the provided README will replace it. Leave the license selector at None so the existing notices are preserved.
6. Click **Create repository**.
7. Choose **Repository → Show in Explorer**.
8. Copy the **contents** of the extracted package into that repository folder. Include `docs`, `app`, `components`, `lib`, `public`, `scripts`, and the other included files. Replace the generated README if asked. Do not copy the ZIP itself or an extra outer folder.
9. Check the structure: `docs/index.html` must be directly inside your repository. You should see `README.md` and `package.json` alongside `docs`.
10. Return to GitHub Desktop. In the Summary box write **Add offline Absolver Pocket**, then click **Commit to main**.
11. Click **Publish repository**. For the free GitHub Pages option, uncheck **Keep this code private**, then publish. This makes the program's code and assets public. Do not add your exported deck backups to the repository.
12. Choose **Repository → View on GitHub**.

The GitHub website uploader limits each batch to 100 files; this app has more artwork files than that. GitHub Desktop is the simpler route for uploading the entire prepared package.

## 2. Turn on the installation page

13. On your repository's GitHub page, open **Settings → Pages**.
14. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
15. Set **Branch** to **main**, and the folder to **/docs**. Click **Save**.
16. Allow a few minutes for deployment. GitHub says publication can take up to 10 minutes.
17. Return to **Settings → Pages** and use the site's **Visit site** link. Keep this exact URL. It normally resembles `https://YOUR-USERNAME.github.io/absolver-pocket-offline/`.

Do not select the repository root as the publishing folder. The `docs` folder already contains the finished app; no separate build workflow is needed for this first publication.

## 3. Install it on your iPhone

18. Send yourself the Pages URL, then open it in **Safari** on your iPhone while connected to the internet. Use the Pages URL, not the GitHub code-repository URL.
19. Open Safari's **Share** menu. Depending on the Safari layout, use the Share button directly or the Page Menu/More button and then Share.
20. Choose **Add to Home Screen**. If it is missing, scroll down and use **Edit Actions** to add it.
21. Enable **Open as Web App** if shown, name the icon **Absolver Local**, and tap **Add**.
22. Close Safari and launch **Absolver Local** from its new Home Screen icon while still online.
23. Open **Deck tools → Offline setup** and wait for **Ready offline**. The same status appears on the Saved decks screen. This confirms the installed app has cached its builders, move data, and artwork.
24. Turn on airplane mode and ensure Wi-Fi is off. Close and reopen the Home Screen app. Check Standard and Plus, open move pictures, and save a test deck. Close and reopen once more to check the test deck is still present.

You only need GitHub sign-in to manage the repository; using the installed app does not require signing in.

## 4. Bring over your current decks once — optional

25. In the original Absolver Pocket app, make sure your desired decks are visible. Open **Saved decks → Transfer or back up your decks → Export all decks**.
26. Save the exported JSON file to Files on your iPhone, or transfer it from your PC using a method you normally use.
27. Launch the new **Absolver Local** Home Screen app. Open **Saved decks → Transfer or back up your decks → Import backup** and select that JSON file. Review and confirm the import.
28. Check your deck names, notes, folders, variations, and both game editions. Use **Merge backup** to update matching decks. New backups preserve identity and edit history; repeated imports do not add duplicates, stale changes cannot replace newer edits, and conflicting deck edits are kept as copies. Newer saved deletions also apply. For older backups, only exact-content matches can be recognized safely; different decks are added. Use **Restore as new copies** only when you deliberately want independent recovery copies.

Older backups from the original app may not include personal Guidelines notes. Copy those notes separately into the new app if needed. Full backups created by this offline edition include them.

Import into the Home Screen app itself. Do not assume an ordinary Safari tab and the installed app share the same saved data. A later edit in this offline edition will not change the original synced app, and vice versa.

## 5. Keep your decks and update the program

- Export **all decks** to Files after important editing sessions. Keep these backups outside the GitHub repository. The full backup covers saved decks, notes, folders, variation links, and personal guidelines; save your draft first.
- Before removing the Home Screen app, clearing website data, replacing your phone, or changing the installation URL, export a backup. Browser storage is not an unconditional permanent backup; iOS may reclaim it under storage pressure.
- To install a newer prepared package: replace the repository's program files and `docs` folder with the new package, commit in GitHub Desktop, and **Push origin**. Preserve existing Git metadata and your separate backup files.
- Wait for Pages to finish publishing, then use **Refresh & update** inside the installed app while online. This downloads program changes; it does not sync or send your decks. Wait for Ready offline again before going offline.
- Keep the same GitHub account, repository name, Pages URL and Home Screen installation to retain the same storage location. Export before renaming or moving anything.

## If something is not working

- **GitHub shows source files instead of the app:** use the Visit site link in Settings → Pages.
- **404 or blank page:** verify main + /docs, confirm `docs/index.html` exists, wait for deployment, then use the exact Pages URL ending in `/`.
- **Offline download paused:** reconnect, keep the installed app open, and press Retry now in Offline setup. Make sure the phone has free storage.
- **Decks are missing in the new edition:** it intentionally starts empty. Import a backup into the new Home Screen app. Your old live app is a separate installation.
- **Phone and PC differ:** after Google setup, connect the same account and sync on the device you edited, then on the other device. Until setup is complete, export a new-format backup and choose Merge backup on the other device. Save your draft before either action.

## Source files and rebuilding — optional, for later edits

- `app/`, `components/`, `hooks/`, `lib/`: the interface, calculations and local storage code.
- `public/`: packaged artwork, icons, reference data and privacy page.
- `lib/google-sync-config.json`: public OAuth client ID configuration (no secret).
- `lib/collection-sync.ts`, `lib/local-sync.ts`, `lib/google-drive-sync.ts`: merge history, safe local application and private Drive transport.
- `scripts/build.mjs` and `scripts/service-worker.js`: static build and offline caching.
- `docs/`: the ready-to-publish app. It is intentionally committed to GitHub.
- `package.json` and `package-lock.json`: reproducible development dependencies.

If you change source code rather than replace a ready-built package, install Node.js 24 LTS, open a terminal in the repository folder, and run:

```sh
npm ci
npm run build
npm run check
```

Commit the changed source and regenerated `docs` folder, then push. Do not upload `node_modules`, `.env` files, credentials or personal deck backups. For local PC preview after building, run `npm run preview`, then open the localhost URL it prints. `npm run dev` is for source development and is not an offline-installation test. Double-clicking `index.html` from File Explorer is not supported.

## Credits and official instructions

- Adaptation and updates: Coovlen.
- Original editor, move artwork and source logic: Morklympious. Original MIT notice is retained at `public/source/LICENSE.txt` and `docs/source/LICENSE.txt`.
- Absolver belongs to Sloclap. This is an unofficial fan tool.
- GitHub Desktop: https://docs.github.com/en/desktop/overview/creating-your-first-repository-using-github-desktop
- GitHub Pages settings: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- GitHub Pages creation and publication timing: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
- iPhone Home Screen apps: https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios
- WebKit storage behavior: https://webkit.org/blog/14403/updates-to-storage-policy/

Updated November 29, 2026 (Pacific time), release 1.1.0. The software has automated build/storage/offline checks; physical iPhone testing remains your final installation check.
