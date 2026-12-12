// Browser-side verification. Runs entirely in the reader's browser:
//   1. canonicalise the passport JSON with JCS (RFC 8785) - same "canonicalize" library as the server
//   2. SHA-256 it (WebCrypto, or a pure-JS fallback on non-secure origins such as http://<LAN-IP>)
//   3. read the checksum from the TAR smart contract itself with eth_call getChecksum(uint256)
//   4. compare.
import canonicalize from '/vendor/canonicalize.js';

// ABI selectors (keccak256 of the signature, first 4 bytes). Contract interface: ITAR.sol in compellio/DCAP.Web.
export const SELECTORS = {
  getChecksum: '0x4c9c2757', // getChecksum(uint256) returns (bytes32)
  totalVersions: '0x0644f83a', // totalVersions() returns (uint256)
};

export function jcs(value) {
  const s = canonicalize(value);
  if (typeof s !== 'string') throw new Error('Value cannot be canonicalised');
  return s;
}

// ---- SHA-256 ----
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
export function sha256Fallback(bytes) {
  const l = bytes.length;
  const withPad = ((l + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(withPad);
  m.set(bytes);
  m[l] = 0x80;
  const bits = l * 8;
  const dv = new DataView(m.buffer);
  dv.setUint32(withPad - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(withPad - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  H.forEach((v, i) => odv.setUint32(i * 4, v));
  return out;
}

const toHex = (bytes) => '0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  if (globalThis.crypto && crypto.subtle) {
    return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
  }
  return toHex(sha256Fallback(bytes)); // http://<LAN IP> is not a secure context: no WebCrypto there
}

export async function jcsHash(value) {
  return sha256Hex(jcs(value));
}

// ---- Chain access ----
export function parseTarId(tarId) {
  const m = /^urn:tar:eip155\.(\d+):(?:0x)?([0-9a-fA-F]{40})$/.exec(String(tarId || '').trim());
  if (!m) throw new Error('Not a TAR id on an EVM chain');
  return { chainId: Number(m[1]), address: '0x' + m[2].toLowerCase() };
}

let rpcId = 1;
export async function rpc(rpcUrl, method, params) {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: rpcId++, method, params }),
  });
  const body = await res.json().catch(() => ({}));
  if (body.error) throw new Error(body.error.message || 'RPC error');
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  return body.result;
}

const uint256 = (n) => BigInt(n).toString(16).padStart(64, '0');

/**
 * Read the checksum of a TAR version straight from its smart contract.
 * The Registry numbers versions from 1; the contract stores them from index 0.
 */
export async function onchainChecksum(rpcUrl, address, registryVersion) {
  const index = registryVersion - 1;
  const data = SELECTORS.getChecksum + uint256(index);
  const raw = await rpc(rpcUrl, 'eth_call', [{ to: address, data }, 'latest']);
  if (!raw || raw.length < 66) throw new Error('Empty result: no TAR contract at this address on this chain');
  return { checksum: ('0x' + raw.slice(2, 66)).toLowerCase(), calldata: data, index };
}

export async function onchainTotalVersions(rpcUrl, address) {
  const raw = await rpc(rpcUrl, 'eth_call', [{ to: address, data: SELECTORS.totalVersions }, 'latest']);
  return Number(BigInt(raw));
}

export async function chainIdOf(rpcUrl) {
  return parseInt(await rpc(rpcUrl, 'eth_chainId', []), 16);
}
