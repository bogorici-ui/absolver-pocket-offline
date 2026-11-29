# Validation record

Prepared November 28, 2026 (Pacific time). Build version: `f5b4afcd266e38af`.

- Production build: passed.
- TypeScript `npx tsc --noEmit`: passed.
- Local storage suite: passed for both editions, save/edit/delete/reload, folders, linked variations, rich personal guideline backups, legacy backups, rollback after failed import, and repository-subpath links/artwork. Collection tests forbid all network requests.
- Offline suite: passed for 225 packaged resources, domain-root and two repository paths, Standard/Plus navigation, artwork, fresh offline launches, interrupted-download recovery, integrity checks and safe cache updates.
- Browser smoke test of the production build at a repository subpath: reached Ready for offline use, saved a deck, reloaded and found the deck, switched editions, equipped Fast Cross, and verified its artwork.
- No account or collection API endpoints are bundled. Dependency downloads use the public npm registry.
- Existing live project was neither modified nor published.

## Remaining installation checks

The package has not been deployed to your GitHub account and has not been tested on your physical iPhone. Follow the README to publish it, install from Safari, then verify an airplane-mode restart and a backup export/import on your phone.
