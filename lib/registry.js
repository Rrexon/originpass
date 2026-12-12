// Thin client for the Compellio Registry API (DCAP.Web) + a one-at-a-time registration queue.
//
// IMPORTANT (found by reading DCAP.Web RestApi/Models/V1/TAR.cs): the Registry computes
//   checksum = SHA-256( tar.Data.RootElement.ToString() )
// i.e. over the raw JSON text it receives, not over a re-canonicalised form. We therefore always
// send the RFC 8785 (JCS) canonical string as the request body. That way
//   SHA-256(JCS(payload)) == checksum stored by the Registry == checksum pushed on-chain.
const { jcs } = require('./jcs');

class Registry {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this._tail = Promise.resolve(); // registration queue
    this.pending = 0;
  }

  /** Run fn after all previously queued registrations finished (parallel registrations are not supported). */
  enqueue(fn) {
    this.pending++;
    const run = this._tail.then(fn, fn);
    this._tail = run.catch(() => {}).finally(() => { this.pending--; });
    return run;
  }

  async _req(method, path, body) {
    const opts = { method, headers: { accept: 'application/json' } };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = jcs(body);
    }
    let res;
    try {
      res = await fetch(this.baseUrl + path, opts);
    } catch (e) {
      throw Object.assign(new Error(`Registry API unreachable at ${this.baseUrl} (is "docker compose up -d" running?)`), { status: 502 });
    }
    const text = await res.text();
    if (res.status === 404) {
      throw Object.assign(new Error('No record with this id in the Registry (wrong id, or the Registry data was reset).'), { status: 404 });
    }
    if (!res.ok) {
      const msg = text && text.length < 2000 ? text : `HTTP ${res.status}`;
      throw Object.assign(new Error(`Registry ${method} ${path} failed: ${res.status} ${msg}`), { status: res.status === 404 ? 404 : 502 });
    }
    return text ? JSON.parse(text) : null;
  }

  /** POST a new TAR (queued). Returns { id, receipt, data, checksum, version, ... } */
  create(payload) {
    return this.enqueue(() => this._req('POST', '', payload));
  }

  /** PUT a new version of an existing TAR (queued). */
  update(id, payload) {
    return this.enqueue(() => this._req('PUT', '/' + encodeURIComponent(id), payload));
  }

  /**
   * POST /api/v1/TAR/find. Tested against DCAP.Web: the filter is a string dictionary; the keys are ignored and each
   * value is matched as text inside the stored records; several entries are combined with OR. Returns every
   * matching VERSION (not just the latest), and 404 when nothing matches.
   */
  async find(text) {
    try {
      const r = await this._req('POST', '/find', { q: String(text) });
      return Array.isArray(r) ? r : r ? [r] : [];
    } catch (e) {
      if (e.status === 404) return []; // the Registry answers 404 when nothing matches
      throw e;
    }
  }

  /** Latest version of a TAR. */
  getLatest(id) {
    return this._req('GET', '/' + encodeURIComponent(id));
  }

  /** A specific version n (1-based, as the Registry numbers them). */
  getVersion(id, n) {
    return this._req('GET', '/version/' + encodeURIComponent(`${id}:${n}`));
  }

  /** All versions 1..latest. */
  async getAllVersions(id) {
    const latest = await this.getLatest(id);
    const out = [];
    for (let n = 1; n < latest.version; n++) out.push(await this.getVersion(id, n));
    out.push(latest);
    return out;
  }
}

module.exports = { Registry };
