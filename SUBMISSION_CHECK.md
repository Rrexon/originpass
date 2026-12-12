# OriginPass: pre-submission check

Run on 12 Dec 2026 on Windows 11, Docker Desktop (Compose v5.8.1), Node.js 26, against the real Compellio Registry
(DCAP.Web `ghcr.io/compellio/dcap-web:latest`) and the local Anvil chain (31337). No mocks. Last commit checked:
`b82b420`. No app behaviour was changed in this pass; only docs were fixed and assets added (listed at the end).

| # | Check | Result | Evidence |
|---|---|---|---|
| 1a | `npm test` | PASS | 42 tests, 42 pass, 0 fail (0.7 s) |
| 1b | `npm run check` against the running stack | PASS | "ALL CHECKS PASSED": POST, PUT, versions; SHA-256(JCS) = Registry checksum = on-chain `getChecksum` |
| 2 | Fresh start from zero, README followed literally | PASS | `docker compose down -v`, then `git clone https://github.com/Rrexon/originpass.git` into an empty temp folder, `npm install` (7 s), `npm run demo` (29 s until the app served the 3 seeded passports). Total 53 s from clone. No manual step needed. In that clone `npm test` 42/42, `npm run check` passed and the demo flow passed 9/9 |
| 3a | `.env` ignored and not tracked | PASS | `.gitignore:2:.env`; `git ls-files \| grep -i env` lists only `.env.example` |
| 3b | `.env` never committed | PASS | `git log --all --stat -- .env` returns nothing |
| 3c | No secrets in tracked files or history | PASS | The actual values of `CONSOLE_PASSWORD`, `ISSUER_PRIVATE_KEY` and `REGISTRY_PRIVATE_KEY` from `.env`: 0 hits in tracked files, 0 hits in `git log --all -p`. The public Anvil test key #0: 0 hits anywhere (it is only written to the git-ignored `.env` by `npm run setup`). Every `0x` + 64-hex value in history is a SHA-256 test vector (`test/jcs.test.js`, 3) or a Registry checksum (`test/fixtures/registry-record.json`, 1). The only password in code is the dummy `test-pass-1234` in `test/auth.test.js` |
| 3d | No junk tracked; repo size | PASS | 69 tracked files; no `node_modules`, no `data/*.json` (only `data/.gitkeep`), no `.env`. `.git` is 6.6 MB; largest tracked file `docs/screenshots/05-verify-full.png` (624 KB) |
| 3e | Required files present and tracked | PASS | LICENSE, README.md, FEATURES.md, .env.example, docker-compose.yml |
| 4 | Docs match the code (24 claims spot-checked) | PASS after 3 doc fixes | See "Docs vs code" below |
| 5 | Demo flow, timed (`node scripts/demo-flow.js`) | PASS | 9/9 steps, 10.0 s total, no page errors (details below) |
| 6 | Behaviour with the Registry stopped | PASS | Console: banner "The Compellio Registry API is not reachable. Start Docker Desktop, then run docker compose up -d in the project folder…", dashboard numbers show "—", passport card shows "Could not load this passport. The Compellio Registry is not reachable…". Verify page: "Could not load this passport. The Compellio Registry is not reachable. Start Docker Desktop, then run: docker compose up -d". No blank page, no page errors. Registry started again afterwards (`/api/health` → registry true) |
| 7 | Seeded data | PASS | After `npm run demo -- --reseed`: walnut table 5 versions (status repaired), oak lounge chair 2 versions with expired certificate "EN 1021-1 flammability test (cigarette)" (2026-11-28), chestnut bookshelf 3 versions ending "recycled". `/api/stats`: 10 of 10 versions verified on-chain, 0 mismatches. Every version carries a valid manufacturer signature |
| 8 | Git state | see notes | Branch `main`, up to date with `origin/main`; last commit `b82b420 Final screenshots, README and FEATURES update`; tags `v1-working` (local only), `v2-final` (on GitHub). `git remote -v`: `origin https://github.com/Rrexon/originpass.git` (fetch/push). After this pass the fixes and assets were committed (`6ba8fa3`, `f358e9a`) and pushed; working tree clean, `main` equal to `origin/main` |

## 5. Demo flow, step by step

| Step | Result | Time |
|---|---|---|
| Sign in to the console (header shows "manufacturer · Manufacturer") | PASS | 2.1 s |
| Create a passport with "Fill example" (new TAR id returned) | PASS | 5.2 s |
| Add a "shipped" event (version 2 appears in the history) | PASS | 0.7 s |
| Public page: green "2 of 2 versions match", "Issued by 0x8aD08d…9Cf018, signature valid" | PASS | 0.3 s |
| Regulator tab (11/11) | PASS | 0.1 s |
| Recycler tab (material breakdown) | PASS | 0.1 s |
| Simulate tampering: red, "carbonFootprint.kgCO2e 38.5 → 28.5" listed | PASS | 0.1 s |
| Change formatting only: green ("Authentic: identical to version 2 on-chain") | PASS | 0.5 s |
| Reset: green | PASS | 0.1 s |
| **Total** | **9/9** | **10.0 s** |

The same script also passed 9/9 in the fresh clone. Most of the time is the Registry deploying a contract (create, about 5 s).

## 4. Docs vs code

Checked automatically against the code and the running app, plus by reading:

| # | Claim (README / FEATURES) | Result |
|---|---|---|
| 1 | npm scripts `setup`, `demo`, `start`, `seed`, `test`, `check`, `shadownet` exist | PASS |
| 2 | Ports 8080 (Registry), 8545 (chain), 5100 (explorer) in docker-compose.yml | PASS |
| 3 | App on port 3000 by default | PASS |
| 4 | All 14 routes in the README API table exist in `server/index.js` | PASS |
| 5 | Console page and write/dashboard APIs need the login | PASS: 4 APIs → 401, `GET /` → 302 to `/login` |
| 6 | Verify, print, passport reads, QR, search, health, chain pass-through are public | PASS: all 200 without login |
| 7 | Session cookie HttpOnly, SameSite=Lax, 8 hours | PASS (`lib/auth.js`) |
| 8 | 10 failed attempts per IP per 10 minutes, then 429 | PASS (`lib/auth.js` and its unit test; the live 429 was tested during development, not in this pass) |
| 9 | FEATURES: 42 unit tests | PASS (matches `npm test`) |
| 10 | Signature = EIP-191 `personal_sign` of `"OriginPass passport signature\n"` + SHA-256(JCS(passport without proof)) | PASS (`lib/signing.js`) |
| 11 | `proof = { type, issuer, signedHash, signature }` | PASS |
| 12 | Browser reads `getChecksum(uint256)` (selector `0x4c9c2757`) and `totalVersions()` | PASS (`public/js/verifier.js`) |
| 13 | EN / SQ switch, `?lang=sq`, choice stored in the browser | PASS (`public/js/i18n.js`) |
| 14 | Search: Registry 404 means "no results"; results capped at 50 | PASS: no-match query → HTTP 200, 0 results |
| 15 | Every path in the README "Project structure" exists | PASS (the checker first flagged `compellio/DCAP.Web` and `fixtures/registry-record.json`; these are a description and a sub-path of `test/`, both fine) |
| 16 | 16 screenshots in docs/screenshots; all README image links resolve | PASS (16 PNGs, 12 links, none dead) |
| 17 | Seed: walnut 5 versions, chair 2, bookshelf 3 | PASS |
| 18 | `.env.example` lists the keys and password with empty values | PASS |
| 19 | `/demo` redirects to the passport with most versions (walnut) | PASS |
| 20 | Shadownet override: `node.shadownet.etherlink.com`, chain 127823, port 8081 | PASS |
| 21 | `ws` pinned via `overrides`, `npm audit` 0 vulnerabilities | PASS (fresh clone: "found 0 vulnerabilities") |
| 22 | README: "The first run downloads about 1 GB of Docker images" | **WRONG → fixed.** The three images use 4.9 GB on disk (Registry 185 MB, Anvil 622 MB, Otterscan 4.08 GB). README now says so |
| 23 | FEATURES: browser test scripts (24-step flow, 29 login checks, 12 search checks) | **Unverifiable → fixed.** Those dev scripts are not in the repo. FEATURES now says so, and points to the new `scripts/demo-flow.js`, which is |
| 24 | README "Tests": `npm test` = 27 unit tests | **WRONG → fixed** (found in a second pass). It is 42 since Phase 3. README now says 42 and lists what the login, signature and Albanian tests cover |

## What could not be fully tested

- **Truly fresh machine:** the fresh-clone test ran on this machine, where the Docker images and Playwright's Chromium
  were already present, so the 53 s does not include the image download (several GB, see claim 22). On a new machine,
  `node scripts/demo-flow.js` also needs `npx playwright install chromium` first (the script header and FEATURES.md say so).
- **Etherlink Shadownet:** not part of this check. A funded run was done afterwards (one passport, 2 versions, verified on chain 127823); see `submission-assets/shadownet/README.txt`.
- **Real phone, screen readers:** not tested (as FEATURES says).

## Changes made in this pass

- `README.md`: corrected the Docker download size (claim 22) and the unit-test count (claim 24); added
  `scripts/demo-flow.js`, `submission-assets/` and this file to the project structure.
- `FEATURES.md`: corrected the browser-test wording and added `scripts/demo-flow.js` (claim 23).
- `scripts/demo-flow.js` (new): the timed demo-flow test.
- `SUBMISSION_CHECK.md` (new): this file.
- `submission-assets/screenshots/` (new): 5 report screenshots and `README.txt`.
- Local state only (not in git): the Docker volumes were reset and the three demo passports re-registered. A fresh
  local chain reuses the same contract addresses, so the demo TAR ids are the same as before; `/demo` opens the walnut table.
