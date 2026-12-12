// JCS (RFC 8785) canonicalisation + SHA-256, shared by server, seed and browser-equivalent logic.
const _c = require('canonicalize');
const canonicalize = _c.default || _c; // v5 is ESM; require() returns the module namespace
const crypto = require('crypto');

/** RFC 8785 canonical JSON string of a value. */
function jcs(value) {
  const s = canonicalize(value);
  if (typeof s !== 'string') throw new Error('Value cannot be canonicalised');
  return s;
}

/** SHA-256 of a UTF-8 string, as 0x-prefixed lowercase hex. */
function sha256Hex(str) {
  return '0x' + crypto.createHash('sha256').update(Buffer.from(str, 'utf8')).digest('hex');
}

/** SHA-256(JCS(value)). */
function jcsHash(value) {
  return sha256Hex(jcs(value));
}

module.exports = { jcs, sha256Hex, jcsHash };
