# OriginPass: Digital Product Passports for Kosovo manufacturers

Proof of concept for the **BlockJump Open Innovation Challenge 2: Digital Product Passports**.

OriginPass lets a Kosovo manufacturer (example: a solid-wood furniture workshop exporting to the EU) issue a
**Digital Product Passport** for each product and keep it up to date over the product's life. Every passport and
every lifecycle update is registered through the **Compellio Registry API** as a Token Asset Record (TAR). A buyer,
regulator or recycler scans the QR code on the product, sees the slice of data that matters to them, and their
browser checks each version against the checksum stored in the passport's smart contract.

> All companies, permits and certificate numbers in the demo data are fictional and marked "(demo)".

---

## Run it from scratch

Tested on Windows 11 with Git Bash, Docker Desktop and Node.js 26. Any OS with Docker and Node.js 18+ should work.

**Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running),
[Node.js 18+](https://nodejs.org/), Git. Ports **3000, 8080, 8545 and 5100** must be free.

```bash
# 1. Get the code
git clone <this repository> originpass
cd originpass

# 2. Install dependencies
npm install

# 3. Create your local config: copies .env.example to .env (git-ignored), starts the local Anvil chain
#    and copies its test account #0 key from the Anvil startup log into .env. No key is stored in the repo.
npm run setup
#    First run downloads the Docker images (about 1 GB in total for all three services).

# 4. Start the Compellio Registry API + local test chain + block explorer
docker compose up -d
#    Wait until http://localhost:8080/swagger opens (a few seconds).

# 5. (Optional) sanity check against the real Registry and chain:
#    POST, PUT, GET versions, recompute SHA-256(JCS) and compare with getChecksum() on-chain
npm run check

# 6. Register 3 demo passports (one with 5 versions)
npm run seed

# 7. Start OriginPass
npm start
```

**Shortcut:** after `npm install`, `npm run demo` does steps 3, 4, 6 and 7 in one go. It runs setup if needed,
starts Docker, waits for the Registry, seeds only if no demo passport exists yet (`npm run demo -- --reseed` forces
a new seed), and starts the server.

Open:

| What | URL |
|---|---|
| Manufacturer console | http://localhost:3000 |
| Public verify page | http://localhost:3000/verify (or scan a QR code) |
| Demo passport (walnut table) | http://localhost:3000/demo |
| Printable passport | "Print passport" on the console or the public page (`/print?id=…`) |
| Registry API (Swagger) | http://localhost:8080/swagger |
| Local block explorer (Otterscan) | http://localhost:5100 |

### Scanning the QR code with a phone

QR codes point to `PUBLIC_BASE_URL`. By default that is `http://localhost:3000`, which only works on the laptop.
To scan with a phone on the same Wi-Fi:

1. Find the laptop's LAN IP: `ipconfig` (look for "IPv4 Address", e.g. `192.168.1.20`).
2. In `.env` set `PUBLIC_BASE_URL=http://192.168.1.20:3000` and restart `npm start`.
3. Allow Node.js through the Windows firewall when asked (private networks).

The phone reaches the chain through the OriginPass server's read-only RPC pass-through, so nothing else needs exposing.
Over plain `http://<LAN-IP>` the browser has no WebCrypto, so the page uses its built-in pure-JS SHA-256 instead
(same result; tested against WebCrypto).

### Reset everything

```bash
docker compose down -v      # deletes chain state and Registry data
docker compose up -d
npm run seed -- --fresh     # --fresh also clears the local passport list
# then (re)start the app: npm start   (stop a running one first, it caches the profile id)
```

### Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Run npm run setup first` when running docker compose | `.env` is missing or its `REGISTRY_PRIVATE_KEY` is empty: run `npm run setup`. (Manual alternative in Git Bash: `cp .env.example .env`, then `REGISTRY_PRIVATE_KEY=x docker compose up -d ethereum`, then copy key (0) under *Private Keys* in `docker compose logs ethereum` into `.env`.) |
| `Contract deployment failed` | The Registry cannot reach the chain or the wallet has no funds. Check `docker compose ps`; restart with `docker compose restart`. |
| `Registry API unreachable` | `docker compose up -d` not running yet, or still starting: wait for http://localhost:8080/swagger. |
| Passport list shows items that fail to load | Chain/Registry volumes were reset but `data/passports.json` was not. Run `npm run seed -- --fresh`. |
| Port already in use | Change the left side of the port mapping in `docker-compose.yml` and the matching URL in `.env`. |

---

## Two-minute demo script

1. **Manufacturer console** (`/`): the header shows passports, versions and how many are verified on-chain. Click
   **New passport**, then **Fill example**, then **Register passport on the Registry**. A progress dialog runs for about
   5 s (the Registry deploys one smart contract per passport), then the TAR id, checksum and QR code appear.
2. **Record a lifecycle event**: choose *Shipped*, enter a destination, then click **Add event as new version**. Version 2
   appears at the top of the passport history.
3. **Public page**: the big green **Verified on-chain · N of N versions** banner. Switch **Buyer / Regulator / Recycler**.
   Open the seeded *Sharr Oak Lounge Chair* (or use **Demo passport** for the walnut table): the chair's Regulator tab
   flags its expired flammability certificate (10 of 11).
4. **Passport history** and **How was this verified?**: each version shows a green check; "Technical proof" lists the
   hash computed in the browser next to the checksum read from the contract with `eth_call getChecksum(n)`.
5. **Tamper test**: click **Simulate tampering** (or change `"kgCO2e": 38.5` to `28.5` by hand). It turns red and shows
   `carbonFootprint.kgCO2e 38.5 → 28.5` with both fingerprints. **Change formatting only** stays green (JCS); **Reset**
   turns it green again.

---

## Architecture

```
 Manufacturer browser                Buyer / regulator / recycler browser (phone via QR)
 ┌────────────────────┐              ┌──────────────────────────────────────────────────┐
 │ manufacturer.html  │              │ verify.html                                      │
 │  form, events, QR  │              │  role tabs · JCS + SHA-256 in browser · eth_call │
 └─────────┬──────────┘              └───────┬───────────────────────────┬──────────────┘
           │ REST (same origin)              │ GET versions              │ JSON-RPC (read-only)
           ▼                                 ▼                           ▼
 ┌──────────────────────────────────────────────────────────────────────────────────────┐
 │ OriginPass server (Node.js / Express, :3000)                                         │
 │  /api/passports ... -> one-at-a-time registration queue -> Registry REST             │
 │  /api/chain        -> read-only pass-through (eth_call, eth_chainId ...)             │
 │  /api/qr/:id       -> QR SVG of the public verify URL                                │
 │  data/passports.json (which TARs this manufacturer created; content lives in TARs)   │
 └───────────┬───────────────────────────────────────────────────────────┬──────────────┘
             │ POST/PUT/GET /api/v1/TAR (JCS body)                       │ eth_call
             ▼                                                           ▼
 ┌───────────────────────────────┐   deploys TAR contract / push()   ┌──────────────────┐
 │ Compellio Registry API        │ ────────────────────────────────▶ │ Anvil test chain │
 │ (DCAP.Web, Docker, :8080)     │                                   │ chain id 31337   │
 └───────────────────────────────┘                                   │ :8545            │
                                                                     └──────────────────┘
```

**How a passport is created.** The manufacturer form is turned into a passport document (`lib/passport.js`) and
`POST /api/v1/TAR` is called. The Registry stores the JSON, computes its SHA-256 and **deploys a TAR smart contract**
holding that checksum. The TAR id is `urn:tar:eip155.31337:<contract address>`. OriginPass keeps the id in
`data/passports.json` and renders a QR code to `/verify?id=<TAR id>`.

**How it is updated.** A lifecycle event (new certificate, shipped, repaired, status change, recycled, note) is
applied to the latest version, giving a complete new document. That document goes to `PUT /api/v1/TAR/{id}`, and the Registry calls
`push(checksum)` on the same contract. Older versions stay readable through `GET /api/v1/TAR/version/{id}:{n}`.

**How a reader trusts it** (`public/js/verifier.js`, runs in the reader's browser):

1. Fetch every version from the Registry.
2. Canonicalise each with JCS (RFC 8785), using the same `canonicalize` npm library the server uses.
3. Compute SHA-256 with WebCrypto, or the built-in JS fallback.
4. Read the checksum **from the smart contract itself**: `eth_call` of `getChecksum(uint256)` (selector `0x4c9c2757`),
   built and decoded in the browser.
5. Green only if they are equal. The page also compares `totalVersions()` on-chain with the number of versions the
   Registry returned, so it can tell if newer versions are being withheld, and checks the RPC endpoint is on the
   TAR's chain.

By default the browser reaches the chain through the OriginPass read-only pass-through. Under **Trust settings** a
reader can enter their own node (e.g. `http://localhost:8545`), and the browser then asks that node directly
without trusting the OriginPass server.

### Facts confirmed against the real Registry (not assumptions)

Read from the DCAP.Web source (`RestApi/Models/V1/TAR.cs`, `Contracts/`) and confirmed with `npm run check`:

* **POST/PUT response:** `{ id, receipt, data, checksum, version, _sdHashes }`, checksum as upper-case hex.
* **The Registry hashes the raw request text**, not a canonical form: `SHA-256(tar.Data.RootElement.ToString())`.
  The same JSON with different whitespace gets a different checksum. OriginPass therefore **always sends the JCS
  string as the request body**, so `SHA-256(JCS(data))` = Registry checksum = on-chain checksum.
* **Version numbering:** the Registry counts versions from 1, while the contract stores them from index 0:
  `getChecksum(0)` is Registry version 1, and `getChecksum(totalVersions())` reverts with `TAR: version does not exist`.
* **Contract ABI used** (from `ITAR.sol` / `DCAPv2Definition.cs`): `getChecksum(uint256) → bytes32`,
  `totalVersions() → uint256`.
* **Parallel registrations are unsafe**, so every POST/PUT goes through one promise queue (`lib/registry.js`), and
  read-modify-write of lifecycle events is serialised as well (`lib/service.js`).

### TAR profile

On first use OriginPass registers a **ProductPassport profile** as its own TAR (a JSON-LD `@context` mapping passport
fields to schema.org and an OriginPass vocabulary). Every passport sets `"@context": "<profile TAR id>"`, following
the "Data initialization" pattern in the DCAP.Web README. The profile's own TAR can be opened and verified on the verify page.

### Passport document (version 1, abbreviated)

```json
{
  "@context": "urn:tar:eip155.31337:0x…profile",
  "@type": "ProductPassport",
  "schema": "originpass/passport/v1",
  "passportId": "OP-XK-WT-…",
  "product": { "name": "Rugova Solid Walnut Dining Table", "model": "RUGOVA-180", "batch": "…", "serial": "…" },
  "manufacturer": { "name": "Bjeshka Woodworks Sh.p.k. (demo)", "address": "…, Pejë, Kosovo", "country": "XK" },
  "countryOfOrigin": "XK",
  "materials": [ { "name": "Solid European walnut", "species": "Juglans regia", "sharePercent": 78,
                   "origin": "Dukagjini plain, Deçan, Kosovo", "recyclable": true,
                   "legalityDocuments": [ { "type": "Tree-felling permit", "reference": "…", "issuer": "Kosovo Forest Agency (AKP)" } ] } ],
  "certificates": [ { "type": "FSC Chain of Custody", "issuer": "…", "number": "…", "validUntil": "2028-11-11" } ],
  "compliance": { "eudrDueDiligenceStatement": "DDS-…", "hsCode": "9403.60", "substancesOfConcern": [] },
  "carbonFootprint": { "kgCO2e": 38.5, "method": "ISO 14067 screening estimate", "boundary": "Cradle-to-gate" },
  "endOfLife": { "repairInstructions": "…", "disassemblySteps": ["…"], "recyclingInstructions": "…" },
  "status": "manufactured",
  "issuedAt": "…", "updatedAt": "…",
  "lifecycle": [ { "type": "created", "at": "…", "actor": "…", "status": "manufactured" } ]
}
```

### Project layout

```
docker-compose.yml     Registry API (DCAP.Web) + Anvil chain + Otterscan, adapted from compellio/DCAP.Web
.env.example           config template (npm run setup creates .env from it; .env is git-ignored)
server/index.js        Express server: static front end, REST API, QR, read-only chain RPC pass-through
lib/registry.js        Registry API client + one-at-a-time queue (JCS request bodies)
lib/chain.js           eth_call getChecksum / totalVersions (Node side, used by `npm run check`)
lib/jcs.js             JCS + SHA-256 (canonicalize + node:crypto)
lib/passport.js        passport document model and lifecycle events
lib/service.js         create/update passports, ProductPassport profile TAR
lib/demo-data.js       fictional demo passports (seed + "Fill example")
lib/store.js           data/passports.json, data/profile.json
public/                manufacturer.html, verify.html, print.html, css, js
public/js/verifier.js  browser-side verification (JCS, SHA-256, eth_call getChecksum)
public/js/rules.js     regulator checklist, certificate validity, tamper diff (pure functions)
scripts/setup.js       npm run setup (creates .env, reads the local Anvil test key)
scripts/seed.js        npm run seed
scripts/check-registry.js  npm run check
scripts/demo.js        npm run demo (setup + docker compose up + seed if needed + start)
scripts/screenshots.js Playwright screenshots of every page (developer tool)
```

### OriginPass server API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/passports` | passports created on this server |
| POST | `/api/passports` | create passport (POST TAR) |
| GET | `/api/passports/:id` | latest version (from Registry) |
| GET | `/api/passports/:id/versions` | all versions (from Registry) |
| POST | `/api/passports/:id/events` | add lifecycle event (PUT TAR → new version) |
| GET | `/api/qr/:id` | QR code (SVG) of the public verify URL |
| POST | `/api/chain` | read-only JSON-RPC pass-through (`eth_call`, `eth_chainId`, …) |
| GET | `/api/health` | Registry/chain reachability, queue length |
| GET | `/api/stats` | dashboard numbers: server-side re-check of every version against the chain |
| GET | `/demo` | redirect to the public page of the passport with the most versions |

### Security notes

* Local test chain only. No private key is stored in the repository: `npm run setup` copies the local Anvil
  chain's test account #0 (a publicly known development key with funds only on that local chain) into the git-ignored
  `.env`. Never use it on a live network.
* The manufacturer console has **no authentication** (PoC). See [FEATURES.md](FEATURES.md).

See **[FEATURES.md](FEATURES.md)** for an exact list of what works, what is partial and what is not built.
