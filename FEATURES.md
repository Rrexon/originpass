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

### Manufacturer view (`/`)
- Form for product, batch/serial, manufacturer, country of origin, materials (species, share, origin, harvest
  geolocation, recyclable, up to 2 legality documents per material), certificates (type, issuer, number, issued, expiry,
  scope), EUDR due-diligence reference, HS code, substances of concern, carbon footprint, repair, spare parts,
  disassembly steps and recycling instructions.
- "Fill example" button loads fictional demo data.
- After registration it shows the TAR id, version, checksum, profile id, and a **QR code** linking to the public verify page.
- Passport list, kept in `data/passports.json` on the server.
- **Lifecycle events** as new versions: new certificate, shipped, repaired, status change, recycled, note.
- **Version history** table with timestamp, event, status, checksum and a link to verify each version.
- Health indicators for the Registry API and the chain, plus a count of queued registrations.

### Public verify page (`/verify?id=…`)
- **Buyer tab:** origin, manufacturer, product data, materials with origin, certificates with validity badges, carbon
  footprint, lifecycle timeline.
- **Regulator tab:** 11-point checklist: identity, country of origin, has certificates, all certificates valid today,
  timber origin and legality documents present, EUDR statement referenced, HS code, composition adds up to 100 %,
  carbon footprint, repair/recycling info, all versions verified on-chain. Also a table of all documents on record.
- **Recycler tab:** material breakdown (bar and table with share, approximate kg, recyclable), recyclable share,
  disassembly steps, substances of concern, recycling and repair instructions, current status.
- **Per-version on-chain verification, done in the browser:** JCS (same `canonicalize` library), SHA-256 (WebCrypto,
  or a built-in JS fallback on non-secure origins, tested to give identical results), and `eth_call getChecksum(n-1)` built and
  decoded in the browser. Shows green "Verified on-chain" or red "Does NOT match" per version and overall, and lists
  the computed hash, the on-chain checksum and the Registry-reported checksum side by side.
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

### Seed and tooling
- `npm run seed` registers 3 fictional passports (plus the profile TAR on a fresh Registry): walnut table (5 versions: issued → certificate added → shipped → in use →
  repaired), oak lounge chair (2 versions, one **expired** certificate so the regulator check fails), chestnut bookshelf
  (3 versions, ending in recycled). It uses the running server's API (shared queue) if the server is up, otherwise it
  talks to the Registry directly. `--fresh` clears the local list, and stale entries are pruned automatically.
- `npm run setup`: creates `.env` and copies the local Anvil test key from the container log, so no key is in the repo.
- `npm run check`: end-to-end check (POST, PUT, versions, hash compare with Registry and chain).
- Responsive layout for phones (verify page tested in a 375 px mobile emulation).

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
- Automated unit-test suite (testing was done with `npm run check`, the seed script and manual browser tests).
