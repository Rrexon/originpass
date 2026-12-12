// Pure passport rules (no DOM): used by the verify page in the browser and by the Node test suite.

/** Midnight (UTC) of the given day; certificate validity is compared per calendar day. */
export const dayStart = (d = new Date()) => new Date(new Date(d).toISOString().slice(0, 10));

/** Validity state of one certificate on `today`. */
export function certState(c, today = dayStart()) {
  if (!c || !c.validUntil) return { cls: 'warn', label: 'no expiry date' };
  const d = new Date(c.validUntil);
  if (isNaN(d)) return { cls: 'warn', label: 'invalid date' };
  const days = Math.round((d - dayStart(today)) / 86400000);
  if (days < 0) return { cls: 'bad', label: `expired ${c.validUntil}`, expired: true, days };
  if (days <= 90) return { cls: 'warn', label: `expires in ${days} days`, valid: true, days };
  return { cls: 'ok', label: `valid until ${c.validUntil}`, valid: true, days };
}

export const isWood = (m) => !!(m && m.species && String(m.species).trim());
export const shareSum = (materials = []) => Math.round(materials.reduce((a, x) => a + (Number(x.sharePercent) || 0), 0) * 100) / 100;

/**
 * Regulator checklist. Returns [{ id, title, status: 'ok'|'bad'|'warn'|'pending', detail }].
 * @param {object} d passport document
 * @param {object} opts { today, chain: { done, total, verified } } on-chain result for the last item
 */
export function regulatorChecks(d, { today = dayStart(), chain = null } = {}) {
  const p = d.product || {}, m = d.manufacturer || {}, c = d.compliance || {}, eol = d.endOfLife || {};
  const certs = d.certificates || [];
  const states = certs.map((x) => ({ c: x, s: certState(x, today) }));
  const expired = states.filter((x) => x.s.expired);
  const soon = states.filter((x) => x.s.cls === 'warn' && x.s.valid);
  const woods = (d.materials || []).filter(isWood);
  const undocumented = woods.filter((w) => !w.origin || !(w.legalityDocuments || []).length);
  const shares = shareSum(d.materials || []);
  const st = (ok, warn) => (ok ? 'ok' : warn ? 'warn' : 'bad');

  const checks = [
    { id: 'identity', title: 'Manufacturer and product identified', status: st(!!(m.name && m.address && p.name && (p.batch || p.serial))),
      detail: `${m.name || '?'} · batch ${p.batch || '?'} · serial ${p.serial || '?'}` },
    { id: 'origin', title: 'Country of origin declared', status: st(!!d.countryOfOrigin), detail: d.countryOfOrigin || 'missing' },
    { id: 'hasCerts', title: 'Has at least one certificate', status: st(certs.length > 0), detail: `${certs.length} certificate(s) on record` },
    { id: 'certsValid', title: 'All certificates valid today (not expired)',
      status: certs.length === 0 ? 'bad' : expired.length ? 'bad' : soon.length ? 'warn' : 'ok',
      detail: expired.length ? `Expired: ${expired.map((x) => `${x.c.type} (${x.c.number}, ${x.c.validUntil})`).join('; ')}`
        : soon.length ? `Expiring within 90 days: ${soon.map((x) => x.c.type).join(', ')}` : certs.length ? 'All valid' : 'No certificates' },
    { id: 'timber', title: 'Timber origin and legality documents present', status: st(woods.length > 0 && undocumented.length === 0),
      detail: !woods.length ? 'No wood material declared' : undocumented.length ? `Missing for: ${undocumented.map((w) => w.name).join(', ')}`
        : woods.map((w) => `${w.species}: ${(w.legalityDocuments || []).map((x) => `${x.type} ${x.reference}`).join(', ')}`).join('; ') },
    { id: 'eudr', title: 'EUDR due-diligence statement referenced', status: st(!!c.eudrDueDiligenceStatement), detail: c.eudrDueDiligenceStatement || 'missing' },
    { id: 'hs', title: 'Customs classification (HS code)', status: st(!!c.hsCode, true), detail: c.hsCode || 'missing' },
    { id: 'composition', title: 'Material composition adds up to 100 %', status: st(Math.abs(shares - 100) < 0.5, true), detail: `${shares} % declared` },
    { id: 'carbon', title: 'Carbon footprint declared', status: st(d.carbonFootprint && d.carbonFootprint.kgCO2e != null),
      detail: d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? `${d.carbonFootprint.kgCO2e} kg CO2e (${d.carbonFootprint.method || 'method not stated'})` : 'missing' },
    { id: 'eol', title: 'Repair and recycling information available', status: st(!!(eol.repairInstructions && eol.recyclingInstructions)),
      detail: [eol.repairInstructions ? 'repair ✓' : 'repair ✗', eol.recyclingInstructions ? 'recycling ✓' : 'recycling ✗',
        (eol.disassemblySteps || []).length ? `${eol.disassemblySteps.length} disassembly steps` : 'no disassembly steps'].join(' · ') },
  ];
  const done = chain && chain.done;
  checks.push({
    id: 'onchain', title: 'Every version matches its on-chain checksum',
    status: !done ? 'pending' : chain.verified === chain.total ? 'ok' : 'bad',
    detail: !done ? 'verifying…' : chain.verified === chain.total ? `${chain.total}/${chain.total} versions verified on-chain` : `${chain.total - chain.verified} version(s) do NOT match`,
  });
  return checks;
}

/** Summary of a checklist: { passed, total, level } where level is ok | warn | bad. */
export function checklistScore(checks) {
  const passed = checks.filter((c) => c.status === 'ok').length;
  const level = passed === checks.length ? 'ok' : checks.some((c) => c.status === 'bad') ? 'bad' : 'warn';
  return { passed, total: checks.length, level };
}

/** Field-level differences between two JSON values: [{ path, was, now }] (undefined = absent). */
export function diffJson(a, b, path = '') {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort();
    return keys.flatMap((k) => diffJson(a[k], b[k], path ? `${path}.${k}` : k));
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const out = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...diffJson(a[i], b[i], `${path}[${i}]`));
    return out;
  }
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [{ path: path || '(root)', was: a, now: b }];
}
