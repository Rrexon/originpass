# OriginPass: Digital Product Passports for Kosovo manufacturers

**A product passport anyone can check against the blockchain, issued by a small Kosovo workshop in under a minute.**

Kosovo furniture workshops exporting to the EU now have to prove where their timber comes from (EU Deforestation
Regulation), and Digital Product Passports are coming under the Ecodesign for Sustainable Products Regulation. OriginPass
lets a manufacturer issue a passport for each product (origin, materials and timber legality documents, certificates,
carbon footprint, repair and recycling instructions) and record its life: certified, shipped, repaired, recycled.
Each passport and each update is a **Token Asset Record** on the **Compellio Registry API**, anchored by a checksum
in its own smart contract. A buyer, regulator or recycler scans the QR code on the product, sees the data that
matters to them, and **their own browser checks every version against the blockchain**. Every version is also
**signed with the manufacturer's own key**, so the page shows who issued it. The interface is in English and Albanian.

## Public testnet proof

One passport is also registered on the public **Etherlink Shadownet testnet** (chain 127823), with 2 versions
(manufactured, shipped), verified 2 of 2 on-chain.
- Contract address: `0x1c488f73f4feefe2ee06d129fc35db0719ac6485`
- TAR id: `urn:tar:eip155.127823:0x1c488f73f4feefe2ee06d129fc35db0719ac6485`
- Explorer: https://shadownet.explorer.etherlink.com (paste the contract address into its search box)
- Screenshots and notes: [submission-assets/shadownet/](submission-assets/shadownet/)

It uses free test tokens and fictional data, no real money.

Proof of concept for the **BlockJump Open Innovation Challenge 2: Digital Product Passports**.
All companies, permits and certificate numbers in the demo data are fictional and marked "(demo)".

| Manufacturer console | Public page: verified on-chain |
|---|---|
| ![Manufacturer console](docs/screenshots/01-manufacturer-dashboard.png) | ![Verify page](docs/screenshots/04-verify-buyer.png) |
| **Regulator view: expired certificate flagged** | **Tamper test: one changed value turns it red** |
| ![Regulator checklist](docs/screenshots/06-verify-regulator.png) | ![Tamper test](docs/screenshots/08-tamper-red.png) |

More in [docs/screenshots](docs/screenshots): [create form](docs/screenshots/03-create-form.png), [version history](docs/screenshots/02b-version-history.png), [recycler view](docs/screenshots/07-verify-recycler.png), [tamper test green](docs/screenshots/08a-tamper-green.png), [printable passport](docs/screenshots/11-printable-passport.png), [Registry search](docs/screenshots/12-registry-search.png), [Albanian interface](docs/screenshots/13-verify-albanian.png), [console sign-in](docs/screenshots/14-console-login.png).

More screenshots in [docs/screenshots](docs/screenshots). Exactly what works and what doesn't: **[FEATURES.md](FEATURES.md)**.

---

## Quick start

You need **Docker Desktop** (running), **Node.js 18 or newer** and **Git**. Ports **3000, 8080, 8545 and 5100**
must be free. Tested on Windows 11 with Git Bash, Docker Desktop and Node.js 26; the same commands work in PowerShell,
macOS and Linux.

```bash
git clone https://github.com/Rrexon/originpass.git
cd originpass
npm install
npm run demo
```

`npm run demo` does everything else: creates `.env`, starts the Registry stack with Docker, waits until it answers,
registers three demo passports (only the first time), and starts the app. The first run downloads the Docker images
(about 4.9 GB on disk: the Registry 185 MB, the Anvil chain 620 MB, the optional Otterscan explorer about 4 GB), so it
takes a while; with the images already present, `npm install` + `npm run demo` took under a minute on the test machine.
Then open **http://localhost:3000**.

**Signing in:** the manufacturer console needs a login; the public pages don't. `npm run setup` creates the user
`manufacturer` with a random password and writes both to `.env` (`CONSOLE_USER`, `CONSOLE_PASSWORD`). Open `.env`
to read the password, or set your own there and restart the server.

### Step by step (what `npm run demo` does)

```bash
npm install            # 1. dependencies

npm run setup          # 2. creates .env from .env.example (git-ignored): console login (CONSOLE_USER/PASSWORD),
                       #    a new manufacturer signing key (ISSUER_PRIVATE_KEY), and the local Anvil chain's
                       #    test account #0 key for the Registry (read from the Anvil startup log). No key is in the repo.

docker compose up -d   # 3. Compellio Registry API (:8080) + local test chain (:8545) + block explorer (:5100).
                       #    Ready when http://localhost:8080/swagger opens.

npm run check          # 4. optional: end-to-end check against the real Registry and chain (POST, PUT, versions,
                       #    SHA-256(JCS) compared with the Registry checksum and getChecksum() on-chain)

npm run seed           # 5. registers 3 demo passports (one with 5 versions), about 30 s

npm start              # 6. starts OriginPass on http://localhost:3000
```

| Open | URL |
|---|---|
| Manufacturer console | http://localhost:3000 |
| Demo passport (public page of the walnut table) | http://localhost:3000/demo |
| Public verify page / lookup | http://localhost:3000/verify |
| Printable passport | "Print passport" on the console or public page (`/print?id=…`) |
| Registry API (Swagger) | http://localhost:8080/swagger |
| Local block explorer (Otterscan) | http://localhost:5100 |

### Tests

```bash
npm test        # 42 unit tests, no Docker needed (node:test)
npm run check   # end-to-end against the running Registry and chain
```

`npm test` covers JCS and SHA-256 against published vectors (RFC 8785, FIPS 180-2), key-order independence, tamper
detection, a real Registry response saved as a fixture (our hash must equal the checksum the Registry computed), the
browser verifier's pure-JS SHA-256 and `getChecksum` calldata, the regulator checklist (expired certificate,
composition not 100 %, missing legality documents), lifecycle events, the one-at-a-time registration queue, the
console login (session cookie, Basic auth, rate limit), the manufacturer signature (forgery and change detection) and
the Albanian interface dictionary.

The two-minute demo also exists as a timed browser test against the running stack. It registers one
new test passport each run and needs `npx playwright install chromium` once:

```bash
node scripts/demo-flow.js   # sign in, create, ship, verify, role tabs, tamper, formatting, reset
```

---

## Two-minute demo

1. **Console** (`/`): sign in (user and password are in `.env`). The dashboard shows passports, versions and how many are verified on-chain. Click
   **New passport → Fill example → Register passport on the Registry**. A progress dialog runs for about 5 s (the
   Registry deploys one smart contract per passport); then the TAR id, checksum and QR code appear.
2. **Record a lifecycle event**: choose *Shipped*, enter a destination, **Add event as new version**. Version 2 appears
   at the top of the passport history.
3. **Public page** (*Public page* button, or **Demo passport** in the header): the green **Verified on-chain · N of N
   versions** banner and, under the product name, **Issued by 0x…, signature valid**. Switch **Buyer / Regulator / Recycler**. The *Sharr Oak Lounge Chair* shows **10 of 11** on the
   Regulator tab because its flammability certificate has expired.
4. **How was this verified?** and the **passport history**: every version has its own check; *Technical proof* shows the
   hash computed in the browser next to the checksum read from the contract with `eth_call getChecksum(n)`.
5. **Tamper test**: **Simulate tampering** (or change `"kgCO2e": 38.5` to `28.5` by hand). It turns red and shows
   `carbonFootprint.kgCO2e 38.5 → 28.5` with both fingerprints. **Change formatting only** stays green; **Reset**
   turns it green again. The tampered copy also fails the manufacturer's signature check.
6. Optional: **EN | SQ** in the header switches the interface to Albanian; **Search the Registry** on `/verify` finds
   passports by any text in them (for example a certificate number).

---

## Architecture

```mermaid
flowchart LR
  subgraph Browsers
    M["Manufacturer console<br/>form · events · QR"]
    R["Buyer / regulator / recycler<br/>verify page: JCS + SHA-256 + eth_call<br/>(runs in the reader's browser)"]
  end
  subgraph S["OriginPass server · Node.js/Express :3000"]
    API["/api/passports<br/>registration queue<br/>(one at a time)"]
    RPC["/api/chain<br/>read-only RPC pass-through"]
    QR["/api/qr/:id"]
    DB[("data/passports.json<br/>list of TAR ids")]
  end
  REG["Compellio Registry API<br/>DCAP.Web in Docker :8080"]
  CH[("Local EVM chain<br/>Anvil, chain id 31337 :8545<br/>one TAR contract per passport")]

  M -- REST --> API
  API -- "POST / PUT / GET /api/v1/TAR<br/>(JCS body)" --> REG
  REG -- "deploy contract / push(checksum)" --> CH
  R -- "GET versions" --> API
  R -- "eth_call getChecksum(n)" --> RPC --> CH
  R -. "optional: reader's own node" .-> CH
  API --- DB
```

**Create.** The form becomes a passport document (`lib/passport.js`) and goes to `POST /api/v1/TAR`. The Registry
stores it, computes its SHA-256 and **deploys a TAR smart contract** holding that checksum. The id is
`urn:tar:eip155.31337:<contract address>`. OriginPass keeps the id and draws a QR code to `/verify?id=<TAR id>`.

**Update.** A lifecycle event (new certificate, shipped, repaired, status change, recycled, note) is applied to the
latest version, giving a complete new document, sent with `PUT /api/v1/TAR/{id}`. The Registry calls `push(checksum)`
on the same contract. Earlier versions stay readable through `GET /api/v1/TAR/version/{id}:{n}`.

**Verify** (`public/js/verifier.js`, in the reader's browser):
1. fetch every version from the Registry;
2. canonicalise each with JCS (RFC 8785), using the same `canonicalize` library as the server;
3. SHA-256 with WebCrypto (or the built-in JS fallback on plain-http LAN addresses);
4. read the checksum **from the smart contract itself**: `eth_call getChecksum(uint256)` (selector `0x4c9c2757`);
5. green only if equal. It also checks that `totalVersions()` on-chain equals the number of versions the Registry
   returned (withheld versions are reported) and that the RPC endpoint is on the TAR's chain.

By default the browser reaches the chain through the server's read-only pass-through. Under **Trust settings** a reader
can enter their own node; the browser then asks it directly, without trusting the OriginPass server.

**Manufacturer signature** (`lib/signing.js`, checked in the browser by `public/js/signature.js`). The checksum on-chain
proves the content was not changed after registration, but not *who* wrote it: the Registry's wallet registers for
everyone. So OriginPass signs every version with the manufacturer's own key (`ISSUER_PRIVATE_KEY`, generated by
`npm run setup`, separate from the Registry wallet) and stores the result in the passport as `proof`:

```
signedHash = SHA-256( JCS( passport without "proof" ) )
signature  = EIP-191 personal_sign("OriginPass passport signature\n" + signedHash)
proof      = { type, issuer: <address>, signedHash, signature }
```

The proof is part of the record the Registry anchors, so the on-chain check is unchanged (it hashes the whole record,
proof included). The verify page recomputes `signedHash`, recovers the signer from the signature (ethers, served
locally at `/vendor/ethers.js`) and shows **Issued by <address>, signature valid**. Limit: the address is not yet
linked to a legal company (no business-register or DID binding); see [FEATURES.md](FEATURES.md).

**Search.** `GET /api/search?q=` calls the Registry's `POST /api/v1/TAR/find` and groups the matching versions per
passport. Tested behaviour of DCAP.Web: the filter is a string dictionary, its keys are ignored, each value is matched
as text inside the stored records (case-insensitive), several values are combined with OR, it returns every matching
*version*, and 404 when nothing matches. The console's passport list also has a local search and status filter.

**Languages.** `public/js/i18n.js` translates the interface (not the passport data, which is shown exactly as signed)
into Albanian with a dictionary plus patterns for text that contains values. The choice is kept in the browser
(`localStorage`), and `?lang=sq` in a link selects it.

**Login.** `lib/auth.js`: one manufacturer account from `.env`, an HttpOnly session cookie (8 h), constant-time
password comparison, 10 failed attempts per IP per 10 minutes. Scripts can use HTTP Basic auth with the same
credentials (`npm run seed` does). The console page and the write/dashboard APIs need the login; the verify page,
printable passport, passport reads, QR codes, search, health and the read-only chain pass-through stay public.

### Facts confirmed against the real Registry

Read from the DCAP.Web source (`RestApi/Models/V1/TAR.cs`, `Contracts/`) and confirmed with `npm run check`:

* **POST/PUT response:** `{ id, receipt, data, checksum, version, _sdHashes }`, checksum in upper-case hex.
* **The Registry hashes the raw request text**, not a canonical form: `SHA-256(tar.Data.RootElement.ToString())`.
  OriginPass therefore **always sends the JCS string as the request body**, so `SHA-256(JCS(data))` = Registry
  checksum = on-chain checksum.
* **Version numbering:** the Registry counts from 1, the contract from index 0: `getChecksum(0)` is version 1, and
  `getChecksum(totalVersions())` reverts with `TAR: version does not exist`.
* **Contract ABI used** (`ITAR.sol` / `DCAPv2Definition.cs`): `getChecksum(uint256) → bytes32`, `totalVersions() → uint256`.
* **Parallel registrations are unsafe**, so every POST/PUT goes through one queue (`lib/registry.js`), and lifecycle
  read-modify-write is serialised too (`lib/service.js`).

### TAR profile

On first use OriginPass registers a **ProductPassport profile** as its own TAR (a JSON-LD `@context` mapping the
fields to schema.org and an OriginPass vocabulary). Every passport sets `"@context": "<profile TAR id>"`, following the
"Data initialization" pattern in the DCAP.Web README. The profile can be opened and verified on the verify page.

<details>
<summary>Passport document (version 1, abbreviated)</summary>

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
</details>

### OriginPass server API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/passports` | passports created on this server |
| POST | `/api/passports` | create passport (POST TAR) |
| GET | `/api/passports/:id` | latest version (from the Registry) |
| GET | `/api/passports/:id/versions` | all versions (from the Registry) |
| POST | `/api/passports/:id/events` | add lifecycle event (PUT TAR → new version) |
| GET | `/api/qr/:id` | QR code (SVG) of the public verify URL |
| POST | `/api/chain` | read-only JSON-RPC pass-through (`eth_call`, `eth_chainId`, …) |
| GET | `/api/health` | Registry and chain reachability, queue length |
| GET | `/api/stats` | dashboard numbers: server-side re-check of every version against the chain |
| GET | `/demo` | redirect to the public page of the passport with the most versions |
| GET | `/api/search?q=` | search all Registry records (`POST /api/v1/TAR/find`), grouped per passport |
| POST | `/api/login`, `/api/logout` · GET `/api/me` | console session |

Needs the console login: `GET /` (console page), `POST /api/passports`, `POST /api/passports/:id/events`,
`GET /api/stats`, `GET /api/demo-input`. Everything else in this table is public.

---

## Project structure

```
docker-compose.yml       Registry API (DCAP.Web) + Anvil chain + Otterscan, adapted from compellio/DCAP.Web
docker-compose.shadownet.yml  optional override: Registry on the Etherlink Shadownet testnet (port 8081)
.env.example             config template (npm run setup creates .env from it; .env is git-ignored)
server/index.js          Express server: static front end, REST API, QR codes, read-only chain RPC pass-through
lib/registry.js          Registry API client + one-at-a-time queue (JCS request bodies)
lib/chain.js             eth_call getChecksum / totalVersions (Node side)
lib/jcs.js               JCS + SHA-256 (canonicalize + node:crypto)
lib/passport.js          passport document model and lifecycle events
lib/service.js           create / update passports, ProductPassport profile TAR
lib/demo-data.js         fictional demo passports (seed + "Fill example")
lib/store.js             data/passports.json, data/profile.json
lib/auth.js              console login (session cookie, Basic auth for scripts, rate limit)
lib/signing.js           manufacturer signature over each version (sign / verify)
public/manufacturer.html console          public/js/manufacturer.js
public/verify.html       public page      public/js/verify.js
public/print.html        printable A4     public/js/print.js
public/js/verifier.js    browser-side verification (JCS, SHA-256, eth_call getChecksum)
public/js/rules.js       regulator checklist, certificate validity, tamper diff (pure functions)
public/js/common.js      header, icons, toasts, formatting
public/js/signature.js   browser-side check of the manufacturer signature
public/js/i18n.js        EN / SQ interface translation
public/login.html        console sign-in    public/js/login.js
public/css/app.css       design system
scripts/demo.js          npm run demo
scripts/setup.js         npm run setup (creates .env, reads the local Anvil test key)
scripts/seed.js          npm run seed
scripts/check-registry.js npm run check
scripts/shadownet.js     npm run shadownet (optional testnet mode, see below)
scripts/screenshots.js   Playwright screenshots of every page (dev tool: node scripts/screenshots.js docs/screenshots)
scripts/demo-flow.js     the two-minute demo as a timed Playwright test (node scripts/demo-flow.js)
test/                    npm test (node:test), fixtures/registry-record.json = real Registry response
docs/                    screenshots, UI audit
submission-assets/       report screenshots and Shadownet evidence (see the README.txt files)
SUBMISSION_CHECK.md      pre-submission check results
```

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Docker is not running` / `error during connect` / `open //./pipe/docker_engine` | Start **Docker Desktop** and wait until it shows *Engine running*, then run the command again. |
| Console asks for a password you don't know | It is `CONSOLE_PASSWORD` in `.env` (user `CONSOLE_USER`, default `manufacturer`). Change it there and restart the server. *Too many failed attempts*: wait 10 minutes or restart the server. |
| Public page says *registered without a manufacturer signature* | The passport was created before `ISSUER_PRIVATE_KEY` existed. Run `npm run setup` (adds the key), restart, and create new passports or re-seed with `npm run seed -- --fresh`. |
| `Run npm run setup first` from docker compose | `.env` is missing or `REGISTRY_PRIVATE_KEY` is empty: run `npm run setup` (Docker must be running). |
| `Contract deployment failed` | The Registry cannot reach the chain, or its wallet has no funds. Check `docker compose ps` (all three services *running*); then `docker compose restart`. After a reset with `docker compose down -v`, re-seed with `npm run seed -- --fresh` (the key in `.env` stays valid). |
| `Registry API unreachable` / red *Registry* dot | The stack is not up yet or still starting: `docker compose up -d`, wait until http://localhost:8080/swagger opens. |
| `EADDRINUSE` / port 3000 already in use | An OriginPass server is already running (`npm run demo` then just prints the URLs). To use another port set `PORT=3001` (and `PUBLIC_BASE_URL=http://localhost:3001`) in `.env`. Find what holds a port: `netstat -ano \| findstr :3000` (Windows) or `lsof -i :3000`. |
| Port 8080, 8545 or 5100 in use | Change the left side of that port in `docker-compose.yml` and the matching URL in `.env`. |
| Passports in the list fail to load ("not found in the Registry") | The Docker volumes were reset but the local list was not: `npm run seed -- --fresh` (or `npm run demo -- --reseed`). |

### Reset everything

```bash
docker compose down -v      # deletes chain state and Registry data
docker compose up -d
npm run seed -- --fresh     # --fresh also clears the local passport list
npm start                   # restart a running server first: it caches the profile id
```

### Scanning the QR code with a phone

QR codes point to `PUBLIC_BASE_URL` (default `http://localhost:3000`, which only works on the laptop). On the same Wi-Fi:

1. Find the laptop's LAN IP with `ipconfig` ("IPv4 Address", e.g. `192.168.1.20`).
2. Set `PUBLIC_BASE_URL=http://192.168.1.20:3000` in `.env` and restart the server.
3. Allow Node.js through the Windows firewall (private networks) when asked.

The phone reaches the chain through the server's read-only pass-through. Over plain `http://<LAN-IP>` browsers have no
WebCrypto, so the page uses its built-in pure-JS SHA-256 (same result; covered by `npm test`).

---

## Optional: Etherlink Shadownet testnet

Off by default; everything above uses the local chain. `docker-compose.shadownet.yml` starts a **second** Registry
next to the local one (port 8081, own data volume) that writes to the public **Etherlink Shadownet** testnet. Only
three Registry values change:

| Setting | Local (default) | Shadownet |
|---|---|---|
| `DCAP__BlockchainUrl` | `http://ethereum:8545/` | `https://node.shadownet.etherlink.com` |
| `DCAP__BlockchainId` | `31337` | `127823` |
| `DCAP__PrivateKey` | Anvil test account #0 | a **new** wallet with test funds (`SHADOWNET_PRIVATE_KEY` in `.env`) |

```bash
npm run shadownet -- key   # creates a NEW wallet in .env, prints only its address
# fund that address with test XTZ: https://shadownet.faucet.etherlink.com
docker compose -f docker-compose.yml -f docker-compose.shadownet.yml up -d registry-api
npm run shadownet          # OriginPass on http://localhost:3001 against the Shadownet Registry
```

Contract links then open https://shadownet.explorer.etherlink.com. Passports created in this mode are listed in
`data/shadownet/` (git-ignored), apart from the local ones.
**Status:** a funded run was done on 12 Dec 2026. One passport (the "Fill example" walnut table) was registered
on Shadownet and given a "shipped" event, so it has 2 versions: contract
[`0x1c488f73f4feefe2ee06d129fc35db0719ac6485`](https://shadownet.explorer.etherlink.com/address/0x1c488f73f4feefe2ee06d129fc35db0719ac6485).
The verify page on :3001 showed "Verified on-chain, 2 of 2 versions" and "signature valid"; `getChecksum` read
directly from the Shadownet RPC equals SHA-256(JCS(data)) for both versions. It cost 0.076 test XTZ. Evidence and
transaction hashes: `submission-assets/shadownet/`. The seeded demo passports stay on the local chain. Network values
from the [Etherlink network information](https://docs.etherlink.com/get-started/network-information) page; the chain id
was confirmed with `eth_chainId` on the RPC node.

## Security notes

* Local test chain by default. No private key is stored in the repository. `npm run setup` writes to the git-ignored
  `.env`: the local Anvil chain's test account #0 (a publicly known development key with funds only on that local
  chain; never use it on a live network), a new random manufacturer signing key, and a random console password.
* The manufacturer console needs a login (one account from `.env`). Over plain http on a LAN the cookie and password
  travel unencrypted; use https (`PUBLIC_BASE_URL=https://…` makes the cookie `Secure`) for anything beyond a demo.

## License

[MIT](LICENSE)
