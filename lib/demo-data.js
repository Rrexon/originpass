// Demo passports. All companies, people, permit and certificate numbers below are FICTIONAL
// and marked "(demo)": they illustrate the data model, they are not real records.

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (n) => iso(new Date(today.getTime() + n * 86400000));
const suffix = () => Math.random().toString(36).slice(2, 6).toUpperCase();

const WORKSHOP = {
  name: 'Bjeshka Woodworks Sh.p.k. (demo)',
  address: 'Rr. Mbretëresha Teutë 14, 30000 Pejë, Kosovo',
  country: 'XK',
  businessRegistrationNo: 'KBRA 811000000 (demo)',
  contact: 'export@bjeshka-woodworks.example',
};

function walnutTable() {
  const s = suffix();
  return {
    input: {
      passportId: `OP-XK-WT-${s}`,
      product: {
        name: 'Rugova Solid Walnut Dining Table',
        category: 'Furniture / Dining tables',
        model: 'RUGOVA-180',
        batch: `B-2026-11-${s}`,
        serial: `RT180-${s}-0007`,
        gtin: '',
        description: 'Hand-made solid walnut dining table, 180 × 90 cm, mortise-and-tenon frame, natural oil finish.',
        dimensions: '180 × 90 × 76 cm',
        weightKg: 54,
        manufacturedOn: addDays(-20),
      },
      manufacturer: WORKSHOP,
      countryOfOrigin: 'XK',
      materials: [
        {
          name: 'Solid European walnut (top and apron)', species: 'Juglans regia', sharePercent: 78,
          origin: 'Dukagjini plain, Deçan municipality, Kosovo (XK)', harvestGeolocation: '42.5402, 20.2887 (demo plot)', recyclable: true,
          legalityDocuments: [
            { type: 'Tree-felling permit', reference: 'AKP/DEC-2026-0412 (demo)', issuer: 'Kosovo Forest Agency (AKP)' },
            { type: 'Timber transport document', reference: 'FD-2026-118245 (demo)', issuer: 'Municipal forestry office, Deçan' },
          ],
        },
        {
          name: 'Solid beech (legs)', species: 'Fagus sylvatica', sharePercent: 15,
          origin: 'Rugova valley, Pejë municipality, Kosovo (XK)', harvestGeolocation: '42.6940, 20.1340 (demo plot)', recyclable: true,
          legalityDocuments: [
            { type: 'Tree-felling permit', reference: 'AKP/PEJ-2026-0977 (demo)', issuer: 'Kosovo Forest Agency (AKP)' },
          ],
        },
        { name: 'Steel corner brackets and screws', species: '', sharePercent: 6, origin: 'EU supplier (DE)', recyclable: true, legalityDocuments: [] },
        { name: 'Linseed-oil and beeswax finish', species: '', sharePercent: 1, origin: 'EU supplier (AT)', recyclable: false, legalityDocuments: [] },
      ],
      certificates: [
        { type: 'FSC Chain of Custody', issuer: 'Demo Certification Body', number: 'DEMO-COC-000123', issuedOn: addDays(-400), validUntil: addDays(700), scope: 'Solid wood furniture' },
        { type: 'ISO 9001:2015 Quality management', issuer: 'Demo Registrar Ltd.', number: 'QMS-XK-2291 (demo)', issuedOn: addDays(-300), validUntil: addDays(795), scope: 'Design and manufacture of wooden furniture' },
      ],
      compliance: {
        eudrDueDiligenceStatement: 'DDS-2026-XK-000412 (demo)',
        hsCode: '9403.60',
        substancesOfConcern: ['None above 0.1% w/w (REACH SVHC candidate list checked)'],
      },
      carbonFootprint: { kgCO2e: 38.5, method: 'ISO 14067 screening estimate (demo)', boundary: 'Cradle-to-gate, incl. kiln drying' },
      endOfLife: {
        repairInstructions: 'Re-oil the top once a year with linseed oil. Loose joints can be re-glued with PVA D3 glue. Scratches: sand lightly with P240 along the grain and re-oil.',
        spareParts: 'Legs, brackets and screws available from the workshop for 10 years.',
        disassemblySteps: [
          'Turn the table upside down on a soft surface.',
          'Unscrew the 8 corner-bracket screws (PH2) and remove the four legs.',
          'Unscrew the apron from the top (6 screws).',
          'Separate the steel brackets from the wood for metal recycling.',
        ],
        recyclingInstructions: 'Walnut and beech are untreated except for natural oil: reuse as solid wood, or recycle as clean wood (EWC 20 01 38). Steel parts go to metal recycling. The finish contains no halogenated or heavy-metal compounds.',
      },
    },
    events: [
      { type: 'certificate_added', note: 'Furniture strength and durability test passed', certificate: { type: 'EN 12521 strength test report (tables)', issuer: 'Demo Furniture Test Lab', number: 'TR-2026-5531 (demo)', issuedOn: addDays(-10), validUntil: addDays(1815), scope: 'Model RUGOVA-180' } },
      { type: 'shipped', destination: 'Möbelhaus Demo GmbH, Munich, DE', reference: 'CMR 0045821 (demo)', note: 'Exported via Merdare border crossing' },
      { type: 'status_change', status: 'in_use', note: 'Sold to end customer, warranty registered' },
      { type: 'repaired', reference: 'Repair ticket R-104 (demo)', note: 'One leg joint re-glued under warranty' },
    ],
  };
}

function oakChair() {
  const s = suffix();
  return {
    input: {
      passportId: `OP-XK-LC-${s}`,
      product: {
        name: 'Sharr Oak Lounge Chair',
        category: 'Furniture / Upholstered seating',
        model: 'SHARR-LC1',
        batch: `B-2026-10-${s}`,
        serial: `SLC1-${s}-0112`,
        description: 'Oak-frame lounge chair with natural wool upholstery and replaceable cushions.',
        dimensions: '72 × 80 × 85 cm',
        weightKg: 14,
        manufacturedOn: addDays(-45),
      },
      manufacturer: WORKSHOP,
      countryOfOrigin: 'XK',
      materials: [
        {
          name: 'Solid oak frame', species: 'Quercus petraea', sharePercent: 70,
          origin: 'Sharr mountains, Prizren region, Kosovo (XK)', harvestGeolocation: '42.1500, 20.9500 (demo plot)', recyclable: true,
          legalityDocuments: [{ type: 'Tree-felling permit', reference: 'AKP/PRZ-2026-0311 (demo)', issuer: 'Kosovo Forest Agency (AKP)' }],
        },
        { name: 'Wool upholstery fabric', species: '', sharePercent: 12, origin: 'Kosovo (XK), local weavers', recyclable: true, legalityDocuments: [] },
        { name: 'Natural latex cushion core', species: '', sharePercent: 15, origin: 'EU supplier (IT)', recyclable: false, legalityDocuments: [] },
        { name: 'Steel fittings', species: '', sharePercent: 3, origin: 'EU supplier (DE)', recyclable: true, legalityDocuments: [] },
      ],
      certificates: [
        { type: 'FSC Chain of Custody', issuer: 'Demo Certification Body', number: 'DEMO-COC-000123', issuedOn: addDays(-400), validUntil: addDays(700), scope: 'Solid wood furniture' },
        { type: 'EN 1021-1 flammability test (cigarette)', issuer: 'Demo Textile Lab', number: 'FL-2023-0901 (demo)', issuedOn: addDays(-1100), validUntil: addDays(-14), scope: 'Wool upholstery fabric' },
      ],
      compliance: { eudrDueDiligenceStatement: 'DDS-2026-XK-000377 (demo)', hsCode: '9401.61', substancesOfConcern: [] },
      carbonFootprint: { kgCO2e: 21.2, method: 'ISO 14067 screening estimate (demo)', boundary: 'Cradle-to-gate' },
      endOfLife: {
        repairInstructions: 'Cushion covers are zipped and replaceable. Re-tighten frame bolts with a 5 mm hex key once a year.',
        spareParts: 'Cushions and covers available for 8 years.',
        disassemblySteps: ['Unzip and remove the cushions.', 'Remove 4 frame bolts (5 mm hex) to separate the side frames.', 'Separate latex core from the wool cover.'],
        recyclingInstructions: 'Oak frame: reuse or clean-wood recycling. Wool cover: textile recycling. Latex core: residual waste (not recyclable today).',
      },
    },
    events: [{ type: 'shipped', destination: 'Interior Demo B.V., Rotterdam, NL', reference: 'CMR 0046110 (demo)' }],
  };
}

function chestnutShelf() {
  const s = suffix();
  return {
    input: {
      passportId: `OP-XK-BS-${s}`,
      product: {
        name: 'Prizren Chestnut Bookshelf',
        category: 'Furniture / Storage',
        model: 'PRZ-BS5',
        batch: `B-2019-04-${s}`,
        serial: `PBS5-${s}-0031`,
        description: 'Five-shelf solid chestnut bookshelf with wooden dowel joints.',
        dimensions: '90 × 32 × 190 cm',
        weightKg: 38,
        manufacturedOn: '2019-04-02',
      },
      manufacturer: WORKSHOP,
      countryOfOrigin: 'XK',
      materials: [
        {
          name: 'Solid sweet chestnut', species: 'Castanea sativa', sharePercent: 96,
          origin: 'Prizren region, Kosovo (XK)', harvestGeolocation: '42.2100, 20.7400 (demo plot)', recyclable: true,
          legalityDocuments: [{ type: 'Tree-felling permit', reference: 'AKP/PRZ-2019-0088 (demo)', issuer: 'Kosovo Forest Agency (AKP)' }],
        },
        { name: 'Beech dowels and water-based lacquer', species: 'Fagus sylvatica', sharePercent: 4, origin: 'Kosovo (XK)', recyclable: true,
          legalityDocuments: [{ type: 'Supplier legality declaration', reference: 'SLD-2019-044 (demo)', issuer: 'Demo dowel supplier, Ferizaj' }] },
      ],
      certificates: [
        { type: 'FSC Chain of Custody', issuer: 'Demo Certification Body', number: 'DEMO-COC-000123', issuedOn: addDays(-400), validUntil: addDays(700), scope: 'Solid wood furniture' },
      ],
      compliance: { eudrDueDiligenceStatement: 'DDS-2026-XK-000590 (demo)', hsCode: '9403.60', substancesOfConcern: [] },
      carbonFootprint: { kgCO2e: 27.9, method: 'ISO 14067 screening estimate (demo)', boundary: 'Cradle-to-gate' },
      endOfLife: {
        repairInstructions: 'Shelves are loose-laid and replaceable.',
        spareParts: 'Shelves available on request.',
        disassemblySteps: ['Remove the loose shelves.', 'Knock out the back panel.', 'Separate the side panels from the fixed shelves (dowel joints).'],
        recyclingInstructions: 'Whole unit is wood: reuse the boards, or clean-wood recycling (EWC 20 01 38).',
      },
    },
    events: [
      { type: 'status_change', status: 'end_of_life', note: 'Returned by owner through take-back programme' },
      { type: 'recycled', facility: 'Demo Wood Recovery Center, Prishtinë', note: 'Boards re-sawn into flooring blanks; dowels and back panel chipped for particleboard' },
    ],
  };
}

module.exports = { // seeded oldest-first so the walnut table (5 versions) ends up at the top of the list
  demoPassports: () => [chestnutShelf(), oakChair(), walnutTable()], demoInput: () => walnutTable().input };
