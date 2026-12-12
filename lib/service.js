// OriginPass application service: shared by the Express server and the seed script.
const { Registry } = require('./registry');
const { buildPassport, applyEvent } = require('./passport');
const store = require('./store');
const { jcsHash } = require('./jcs');
const { signDocument, withoutProof, issuerAddress } = require('./signing');

const PROFILE_IRI = 'https://originpass.example/profiles/ProductPassport/v1';

/**
 * The "ProductPassport" TAR profile. Registered once as its own TAR; every passport points to it via @context,
 * following the Compellio pattern described under "Data initialization" in the DCAP.Web README.
 */
const PROFILE_DOC = {
  '@context': {
    '@version': 1.1,
    schema: 'http://schema.org/',
    xsd: 'http://www.w3.org/2001/XMLSchema#',
    op: 'https://originpass.example/vocab#',
    ProductPassport: 'op:ProductPassport',
    passportId: { '@id': 'op:passportId', '@type': 'xsd:string' },
    product: { '@id': 'schema:Product' },
    name: { '@id': 'schema:name' },
    category: { '@id': 'schema:category' },
    model: { '@id': 'schema:model' },
    batch: { '@id': 'op:batch' },
    serial: { '@id': 'schema:serialNumber' },
    gtin: { '@id': 'schema:gtin' },
    manufacturer: { '@id': 'schema:manufacturer' },
    countryOfOrigin: { '@id': 'schema:countryOfOrigin' },
    materials: { '@id': 'schema:material', '@container': '@list' },
    certificates: { '@id': 'op:certificate', '@container': '@list' },
    carbonFootprint: { '@id': 'op:carbonFootprint' },
    kgCO2e: { '@id': 'op:kgCO2e', '@type': 'xsd:decimal' },
    endOfLife: { '@id': 'op:endOfLife' },
    status: { '@id': 'op:lifecycleStatus' },
    lifecycle: { '@id': 'op:lifecycleEvent', '@container': '@list' },
    issuedAt: { '@id': 'op:issuedAt', '@type': 'xsd:dateTime' },
    updatedAt: { '@id': 'op:updatedAt', '@type': 'xsd:dateTime' },
  },
  '@id': PROFILE_IRI,
  'schema:title': 'OriginPass Digital Product Passport profile (furniture & wood products)',
  'schema:description':
    'Profile for Digital Product Passports of products made in Kosovo for export to the EU: origin, materials, timber legality (EUDR), certificates, carbon footprint, repair, recycling and lifecycle status.',
  'schema:version': '1.0',
};

class OriginPassService {
  constructor({ registryUrl, issuerKey = process.env.ISSUER_PRIVATE_KEY }) {
    this.registry = new Registry(registryUrl);
    this.issuerKey = /^0x[0-9a-fA-F]{64}$/.test(String(issuerKey || '').trim()) ? String(issuerKey).trim() : null;
    this._profilePromise = null;
  }

  /** Make sure the ProductPassport profile TAR exists in this Registry; register it once if not. */
  ensureProfile() {
    if (!this._profilePromise) {
      this._profilePromise = (async () => {
        const saved = store.getProfile();
        if (saved && saved.id) {
          try {
            const tar = await this.registry.getLatest(saved.id);
            if (tar && tar.data && tar.data['@id'] === PROFILE_IRI) return saved;
          } catch (e) {
            if (e.status !== 404) throw e;
          }
        }
        const tar = await this.registry.create(PROFILE_DOC);
        const profile = { id: tar.id, iri: PROFILE_IRI, checksum: tar.checksum, createdAt: new Date().toISOString() };
        store.saveProfile(profile);
        return profile;
      })().finally(() => {
        // Only de-duplicate concurrent calls; re-check the Registry next time, so a Registry reset
        // (docker compose down -v) while the server runs never leaves passports pointing at a stale profile id.
        this._profilePromise = null;
      });
    }
    return this._profilePromise;
  }

  async createPassport(input) {
    const profile = await this.ensureProfile();
    const doc = this._sign(buildPassport(input, { profileId: profile.id }));
    const tar = await this.registry.create(doc);
    this._assertChecksum(tar, doc);
    store.upsertPassport({
      id: tar.id,
      passportId: doc.passportId,
      name: doc.product.name,
      batch: doc.product.batch,
      serial: doc.product.serial,
      manufacturer: doc.manufacturer.name,
      status: doc.status,
      version: tar.version,
      createdAt: doc.issuedAt,
      updatedAt: doc.updatedAt,
    });
    return tar;
  }

  /** Read-modify-write of the latest version, serialised so two events can never overwrite each other. */
  addEvent(id, event) {
    const run = (this._eventTail || Promise.resolve()).then(() => this._addEvent(id, event));
    this._eventTail = run.catch(() => {});
    return run;
  }

  async _addEvent(id, event) {
    const latest = await this.registry.getLatest(id);
    const doc = this._sign(applyEvent(withoutProof(latest.data), event));
    const tar = await this.registry.update(id, doc);
    this._assertChecksum(tar, doc);
    const known = store.listPassports().find((x) => x.id === id);
    if (known) store.upsertPassport({ id, status: doc.status, version: tar.version, updatedAt: doc.updatedAt });
    return tar;
  }

  /** Manufacturer signature over the version (skipped, with a warning, if no ISSUER_PRIVATE_KEY is configured). */
  _sign(doc) {
    if (!this.issuerKey) {
      if (!this._warnedNoKey) console.warn('[warn] ISSUER_PRIVATE_KEY not set: passports are registered WITHOUT a manufacturer signature (run npm run setup)');
      this._warnedNoKey = true;
      return doc;
    }
    return signDocument(doc, this.issuerKey);
  }

  get issuerAddress() {
    return this.issuerKey ? issuerAddress(this.issuerKey) : null;
  }

  /** Sanity check: the Registry must have hashed exactly the JCS bytes we sent. */
  _assertChecksum(tar, doc) {
    const local = jcsHash(doc);
    if (String(tar.checksum).toLowerCase() !== local) {
      console.warn(`[warn] Registry checksum ${tar.checksum} differs from local SHA-256(JCS) ${local} for ${tar.id}`);
    }
  }
}

module.exports = { OriginPassService, PROFILE_DOC, PROFILE_IRI };
