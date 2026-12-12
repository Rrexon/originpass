# OriginPass: feature status

An honest list of what this proof of concept does. Everything marked **Works** was tested against the real Registry
API (DCAP.Web Docker image `ghcr.io/compellio/dcap-web:latest`) and the local Anvil chain. No mocks were used.

## Works

### Registry API integration
- **Create passport:** `POST /api/v1/TAR` with the passport JSON. Response fields used: `id`, `version`, `checksum`, `data`.
- **Lifecycle updates:** `PUT /api/v1/TAR/{id}` creates a new version, and earlier versions stay readable.
- **Read:** `GET /api/v1/TAR/{id}` (latest) and `GET /api/v1/TAR/version/{id}:{n}` (each version) for the history.
- **JCS request bodies:** the Registry hashes the raw request text, so OriginPass always sends the RFC 8785 canonical
  string. Confirmed: SHA-256(JCS(data)) = Registry `checksum` = on-chain `getChecksum`.
- **One registration at a time:** all POST/PUTs go through one queue, and lifecycle read-modify-write is serialised too.
  Tested with 3 simultaneous creates and 2 simultaneous events on one passport: all succeeded, nothing was lost.
- **TAR profile:** a `ProductPassport` profile is registered as its own TAR on first use. Every passport points to it
  via `@context`.

### Manufacturer console (`/`)
- **Dashboard header:** passports issued, versions recorded, versions verified on-chain, Registry and chain health and
  the registration queue. "Verified" is a server-side re-check (`GET /api/stats`): for every version of every listed
  passport, SHA-256(JCS(data)) from the Registry is compared with `getChecksum` read from its contract. While the
  Registry is down the numbers show "—".
- **Passport list** with lifecycle-status badge, version number and an on-chain badge per passport
  ("on-chain", "mismatch" or "unreachable", from the same server-side check).
- Form grouped into 6 numbered sections. Form for product, batch/serial, manufacturer, country of origin, materials (species, share, origin, harvest
  geolocation, recyclable, up to 2 legality documents per material), certificates (type, issuer, number, issued, expiry,
  scope), EUDR due-diligence reference, HS code, substances of concern, carbon footprint, repair, spare parts,
  disassembly steps and recycling instructions.
- "Fill example" button loads fictional demo data.
- **Inline validation** before anything is sent: required product and manufacturer names, certificate expiry after
  issue date, material shares must add up to 100 % (a live composition meter shows the sum). Legality-document fields
  appear only for materials with a wood species (or with documents already filled in).
- **Registration progress dialog** with three steps (canonicalise, Registry deploys the contract, checksum anchored)
  while the 4–5 s POST runs, then links to the passport and its public page. The steps are a fixed description of
  what the server does; they are advanced by timers and by the response, not by live progress events from the Registry.
- **Toasts** for success and errors, and **friendly error messages** (Registry unreachable, contract deployment failed,
  unknown id) with the fix (for example `docker compose up -d`). A banner appears when the Registry or chain is down.
- Passport detail: TAR id, latest version, checksum, contract address (with explorer link), profile id, each with a
  copy button, and a **QR code** linking to the public verify page.
- Passport list, kept in `data/passports.json` on the server.
- **Lifecycle events** as new versions: new certificate, shipped, repaired, status change, recycled, note
  (segmented selector; certificate type and note text are validated).
- **Version history** as a timeline, newest first: event, version, status, timestamp, short checksum and a link that
  opens the public page focused on that version (`/verify?id=…&v=n`).
- Empty state when no passports exist.
- Health indicators for the Registry API and the chain, plus a count of queued registrations.

### Public verify page (`/verify?id=…`)
- **Verification result first:** a large banner, green "Verified on-chain · N of N versions match", red "Does NOT
  match the blockchain", or amber "Could not reach the blockchain", with the time of the check, the contract and the
  chain id.
- Product summary: name, manufacturer, status, origin, last update, carbon footprint, valid certificates, version count.
- Role tabs are keyboard accessible (arrow keys, Home, End) with proper tab roles.
- **Buyer tab:** origin, manufacturer, product data, materials with origin, certificates with validity badges, carbon
  footprint, lifecycle timeline.
- **Regulator tab:** 11-point checklist: identity, country of origin, has certificates, all certificates valid today,
  timber origin and legality documents present, EUDR statement referenced, HS code, composition adds up to 100 %,
  carbon footprint, repair/recycling info, all versions verified on-chain. Also a table of all documents on record.
- **Recycler tab:** material breakdown (bar and table with share, approximate kg, recyclable), recyclable share,
  disassembly steps, substances of concern, recycling and repair instructions, current status.
- **Version timeline with per-version proof**, done in the browser: JCS (same `canonicalize` library), SHA-256 (WebCrypto,
  or a built-in JS fallback on non-secure origins, tested to give identical results), and `eth_call getChecksum(n-1)` built and
  decoded in the browser. Shows green "Verified on-chain" or red "Does NOT match" per version and overall. An expandable
  "Technical proof" per version lists the computed hash, the on-chain checksum, the Registry-reported checksum, the
  exact Registry request, contract call and calldata.
- **"How was this verified?"** panel: the four steps (fetch, canonicalise, hash, compare with the contract) in plain
  language, with the technical detail under each.
- Extra checks: the RPC chain id must equal the TAR's chain id, and `totalVersions()` on-chain must equal the number of versions
  the Registry returned (a warning appears if the Registry withholds versions).
- **Trust settings:** the reader can replace the default RPC pass-through with their own node URL (tested with
  `http://localhost:8545` directly from the browser).
- Link from the verification details to the contract in the local block explorer (Otterscan, `localhost:5100`).
- Non-passport TARs (such as the profile) show their raw content and are verified the same way.
- Lookup form when no id is given, and a clear error for an unknown id.

### Tamper test
- Editable JSON box on the verify page, prefilled with the Registry copy of the selected version. It re-verifies
  against the on-chain checksum on every keystroke. Changing one character turns it red, and reformatting or
  reordering keys keeps it green. Invalid JSON is reported.
- **Before/after:** when red, it lists which fields differ from the Registry copy (for example
  `carbonFootprint.kgCO2e 38.5 → 28.5`) and shows both fingerprints (on-chain and of the edited copy).
- One-click buttons: **Simulate tampering** (lowers the carbon footprint by 10 kg), **Change formatting only**
  (reverses key order and spacing: stays green), **Reset**.

### Printable passport (`/print?id=…`)
- One A4 sheet: product, materials with legality documents, certificates with validity, repair, disassembly, recycling,
  history, QR code, TAR id and checksum. It re-verifies the latest version on-chain when opened and prints the result
  (green or red strip). "Print / Save as PDF" uses the browser's print dialog; there is no server-side PDF generator.
  Checked with Chrome's print rendering (A4).

### Tests
- `npm test`: 27 unit tests with `node:test` (no Docker needed):
  - SHA-256 against FIPS 180-2 vectors; JCS against the RFC 8785 example and key-sorting rules; unrepresentable values
    rejected;
  - hash independent of key order and formatting; changed values, array order or one character change the hash;
  - a **real Registry response** (`test/fixtures/registry-record.json`, a demo passport version) whose
    SHA-256(JCS(data)) must equal the checksum the Registry computed;
  - the **browser verifier** (`public/js/verifier.js`): pure-JS SHA-256 equals `node:crypto` on vectors and 200
    random inputs, browser JCS/hash equal the Node result, TAR id parsing, `getChecksum(version - 1)` calldata;
  - regulator checklist on the demo passports (table and shelf 11/11; chair fails only on the expired certificate),
    composition not 100 % (warning), missing legality documents, no certificates, certificate-expiry day boundaries,
    tamper diff;
  - lifecycle events (status changes, previous version not mutated, invalid events rejected with 400);
  - registration queue with a stubbed `fetch`: never two requests at once, submission order kept, a failure does not
    block later ones, JCS request bodies, clear error when the Registry is unreachable. (Checked that the test fails
    when the queue is bypassed.)
- `npm run check`: end-to-end against the running Registry and chain (unchanged).
- **Fresh-clone test:** the repository was cloned into an empty folder (with no `.env` or `node_modules`), and
  `npm install` + `npm run demo` were run with new Docker volumes. Setup, Registry start, seeding and the server
  worked without manual steps, and `npm test`, `npm run check` and a 17-step browser test (create, event, verify,
  keyboard tabs, tamper, error states) passed on that instance. Done on Windows 11 with Docker Desktop and Node.js 26
  only.
- `npm audit`: 0 vulnerabilities. `ws` (pulled in by `ethers`, which OriginPass uses only to encode contract
  calls) is pinned to a fixed release through `overrides` in `package.json`.

### Seed and tooling
- `npm run seed` registers 3 fictional passports (plus the profile TAR on a fresh Registry): walnut table (5 versions: issued → certificate added → shipped → in use →
  repaired), oak lounge chair (2 versions, one **expired** certificate so the regulator check fails), chestnut bookshelf
  (3 versions, ending in recycled). It uses the running server's API (shared queue) if the server is up, otherwise it
  talks to the Registry directly. `--fresh` clears the local list, and stale entries are pruned automatically.
- `npm run demo`: one command that runs setup if needed, `docker compose up -d`, waits for the chain and Registry,
  seeds only if no listed passport is readable in the Registry (`--reseed` forces it), then starts the server (or
  reports that it is already running) and prints the URLs. Stops with a clear message if Docker is not running.
- `/demo` (also "Demo passport" in the header) redirects to the public page of the listed passport with the most
  versions (the walnut table after seeding).
- `npm run setup`: creates `.env` and copies the local Anvil test key from the container log, so no key is in the repo.
- `npm run check`: end-to-end check (POST, PUT, versions, hash compare with Registry and chain).
- Responsive layout for phones: console, verify and print pages checked at 390 px wide (no horizontal scrolling).
- Self-hosted fonts (Inter, JetBrains Mono from npm), so the pages look the same without internet.
- Accessibility basics: skip link, visible focus outlines, labels on every form field, `aria-live` for results and
  toasts, colour contrast of text checked at WCAG AA (4.5:1) on the console and verify pages with a script. No
  screen-reader testing was done.
- `scripts/screenshots.js`: Playwright screenshots of every page (developer tool); output in `docs/screenshots`.
- MIT licence (`LICENSE`).

## Partial / limitations

- **Timestamps** in the version history come from the passport document itself (`updatedAt`, lifecycle `at`). They are
  covered by the on-chain hash (they cannot be changed afterwards), but they are claimed by the manufacturer.
  Block timestamps of the chain transactions are not read.
- **Regulator checklist** is a demonstration rule set evaluated in the browser. It is not a legal assessment under
  EUDR or ESPR. Certificate validity is judged from the dates written in the passport. Nothing is checked with the issuing
  bodies, and permit and DDS references are not looked up anywhere.
- **Profile:** the JSON-LD `@context` is illustrative. Passports are not validated against the profile, no JSON-LD
  processing is done, and the profile is not chained to Compellio's root asset schema.
- **Data availability** still depends on the Registry: the page proves the content is unchanged, but if the Registry
  is down, nothing can be shown.
- **Default chain access goes through the OriginPass server** (read-only pass-through). Independent verification requires the
  reader to enter their own RPC URL in Trust settings.
- **QR on a real phone** needs `PUBLIC_BASE_URL` set to the laptop's LAN IP. The mobile layout was tested in browser
  emulation only, not on a physical phone.
- **Registration speed:** creating a passport takes about 4–5 s, because the Registry deploys a contract and waits.
  Updates take about 1 s.
- **After a full reset** (`docker compose down -v`) the fresh Anvil chain hands out the same contract addresses again,
  so an old QR code or TAR id can point to a different, new record. Fine for a local demo; a persistent chain avoids it.
- Records created by *other* clients that POST non-canonical JSON will show "Does NOT match" here, because the
  Registry hashes their raw text while OriginPass hashes JCS. This is intended: OriginPass only vouches for JCS-anchored records.

## Not built

- Authentication or roles: anyone who can reach the manufacturer console (or the Registry) can create and update passports.
- Digital signatures of the manufacturer or certificate issuers (DIDs, verifiable credentials).
- Selective disclosure (the Registry offers `_sdHashes` / `POST /TAR/sd/{id}`; not used).
- Deployment to a public testnet or mainnet; only the local Anvil chain (31337) is used.
- Editing base passport fields after issue (only lifecycle events), deleting or archiving passports.
- Search (the Registry's `POST /TAR/find` is not used), multiple languages, GS1 Digital Link QR format.
- Integration with the EU DPP registry, EUDR information system, or certification bodies.
