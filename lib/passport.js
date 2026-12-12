// OriginPass passport document model: builds the JSON registered as a TAR, and applies lifecycle events.
// Every version stored in the Registry is a complete, self-contained passport document,
// so any single version can be verified on its own against the on-chain checksum.

const SCHEMA = 'originpass/passport/v1';
const STATUSES = ['manufactured', 'in_stock', 'shipped', 'sold', 'in_use', 'repaired', 'end_of_life', 'recycled'];
const EVENT_TYPES = ['certificate_added', 'shipped', 'repaired', 'status_change', 'recycled', 'note'];

const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const num = (v) => {
  if (v === '' || v === undefined || v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const list = (v) => (Array.isArray(v) ? v : []);
const lines = (v) => (Array.isArray(v) ? v : str(v).split('\n')).map(str).filter(Boolean);

function cleanCertificate(c) {
  return {
    type: str(c.type),
    issuer: str(c.issuer),
    number: str(c.number),
    issuedOn: str(c.issuedOn) || null,
    validUntil: str(c.validUntil) || null,
    scope: str(c.scope) || null,
  };
}

function cleanMaterial(m) {
  return {
    name: str(m.name),
    species: str(m.species) || null,
    sharePercent: num(m.sharePercent),
    origin: str(m.origin) || null, // e.g. "Rugova forest, Pejë, Kosovo (XK)"
    harvestGeolocation: str(m.harvestGeolocation) || null,
    recyclable: m.recyclable === true || m.recyclable === 'true' || m.recyclable === 'on',
    legalityDocuments: list(m.legalityDocuments)
      .map((d) => ({ type: str(d.type), reference: str(d.reference), issuer: str(d.issuer) || null }))
      .filter((d) => d.type || d.reference),
  };
}

/**
 * Build passport version 1 from manufacturer form input.
 * @param {object} input form data
 * @param {object} opts { profileId }
 */
function buildPassport(input, { profileId } = {}) {
  const now = new Date().toISOString();
  const name = str(input.product && input.product.name);
  if (!name) throw Object.assign(new Error('Product name is required'), { status: 400 });
  const manufacturerName = str(input.manufacturer && input.manufacturer.name);
  if (!manufacturerName) throw Object.assign(new Error('Manufacturer name is required'), { status: 400 });

  const p = input.product || {};
  const m = input.manufacturer || {};
  const cf = input.carbonFootprint || {};
  const eol = input.endOfLife || {};

  const doc = {};
  if (profileId) doc['@context'] = profileId;
  Object.assign(doc, {
    '@type': 'ProductPassport',
    schema: SCHEMA,
    passportId: str(input.passportId) || `OP-${Date.now().toString(36).toUpperCase()}`,
    product: {
      name,
      category: str(p.category) || null,
      model: str(p.model) || null,
      batch: str(p.batch) || null,
      serial: str(p.serial) || null,
      gtin: str(p.gtin) || null,
      description: str(p.description) || null,
      dimensions: str(p.dimensions) || null,
      weightKg: num(p.weightKg),
      manufacturedOn: str(p.manufacturedOn) || null,
    },
    manufacturer: {
      name: manufacturerName,
      address: str(m.address) || null,
      country: str(m.country) || 'XK',
      businessRegistrationNo: str(m.businessRegistrationNo) || null,
      contact: str(m.contact) || null,
    },
    countryOfOrigin: str(input.countryOfOrigin) || 'XK',
    materials: list(input.materials).map(cleanMaterial).filter((x) => x.name),
    certificates: list(input.certificates).map(cleanCertificate).filter((x) => x.type || x.number),
    compliance: {
      eudrDueDiligenceStatement: str(input.compliance && input.compliance.eudrDueDiligenceStatement) || null,
      hsCode: str(input.compliance && input.compliance.hsCode) || null,
      substancesOfConcern: lines(input.compliance && input.compliance.substancesOfConcern),
    },
    carbonFootprint: {
      kgCO2e: num(cf.kgCO2e),
      method: str(cf.method) || null,
      boundary: str(cf.boundary) || null,
    },
    endOfLife: {
      repairInstructions: str(eol.repairInstructions) || null,
      spareParts: str(eol.spareParts) || null,
      disassemblySteps: lines(eol.disassemblySteps),
      recyclingInstructions: str(eol.recyclingInstructions) || null,
    },
    status: STATUSES.includes(str(input.status)) ? str(input.status) : 'manufactured',
    issuedAt: now,
    updatedAt: now,
    lifecycle: [
      { type: 'created', at: now, actor: manufacturerName, note: 'Passport issued by manufacturer', status: 'manufactured' },
    ],
  });
  return doc;
}

/**
 * Apply a lifecycle event to the latest passport data and return the next version's document.
 * The previous document is not mutated.
 */
function applyEvent(current, event) {
  const type = str(event.type);
  if (!EVENT_TYPES.includes(type)) throw Object.assign(new Error(`Unknown event type "${type}"`), { status: 400 });
  const doc = JSON.parse(JSON.stringify(current));
  const now = new Date().toISOString();
  const entry = { type, at: now, actor: str(event.actor) || (doc.manufacturer && doc.manufacturer.name) || 'unknown' };
  if (str(event.note)) entry.note = str(event.note);

  switch (type) {
    case 'certificate_added': {
      const c = cleanCertificate(event.certificate || {});
      if (!c.type && !c.number) throw Object.assign(new Error('Certificate type or number is required'), { status: 400 });
      doc.certificates = list(doc.certificates).concat([c]);
      entry.certificate = c;
      break;
    }
    case 'shipped':
      if (str(event.destination)) entry.destination = str(event.destination);
      if (str(event.reference)) entry.reference = str(event.reference);
      doc.status = 'shipped';
      break;
    case 'repaired':
      if (str(event.reference)) entry.reference = str(event.reference);
      doc.status = 'repaired';
      break;
    case 'recycled':
      if (str(event.facility)) entry.facility = str(event.facility);
      doc.status = 'recycled';
      break;
    case 'status_change': {
      const s = str(event.status);
      if (!STATUSES.includes(s)) throw Object.assign(new Error(`Status must be one of ${STATUSES.join(', ')}`), { status: 400 });
      doc.status = s;
      break;
    }
    case 'note':
      if (!entry.note) throw Object.assign(new Error('A note is required'), { status: 400 });
      break;
  }
  entry.status = doc.status;
  doc.lifecycle = list(doc.lifecycle).concat([entry]);
  doc.updatedAt = now;
  return doc;
}

module.exports = { SCHEMA, STATUSES, EVENT_TYPES, buildPassport, applyEvent };
