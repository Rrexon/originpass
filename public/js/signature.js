// Browser-side check of the manufacturer's signature (same rules as lib/signing.js on the server).
// ethers (served from node_modules at /vendor/ethers.js) is loaded only when a passport carries a signature.
import { jcsHash } from './verifier.js';

export const PROOF_TYPE = 'OriginPassEthereumPersonalSign2026';
export const MESSAGE_PREFIX = 'OriginPass passport signature\n';
let ethersP = null;
const ethers = () => (ethersP = ethersP || import('/vendor/ethers.js'));

export const withoutProof = (doc) => {
  const { proof, ...rest } = doc || {};
  return rest;
};

/** { signed, valid, issuer, reason } */
export async function verifySignature(doc) {
  const p = doc && doc.proof;
  if (!p) return { signed: false, valid: false, reason: 'no signature' };
  try {
    if (p.type !== PROOF_TYPE) return { signed: true, valid: false, issuer: p.issuer, reason: `unknown proof type ${p.type}` };
    const hash = await jcsHash(withoutProof(doc));
    if (hash !== String(p.signedHash).toLowerCase()) return { signed: true, valid: false, issuer: p.issuer, reason: 'content changed after signing' };
    const { verifyMessage, getAddress } = await ethers();
    const recovered = verifyMessage(MESSAGE_PREFIX + hash, p.signature);
    if (getAddress(recovered) !== getAddress(p.issuer)) return { signed: true, valid: false, issuer: p.issuer, reason: `signed by ${recovered}, not by the stated issuer` };
    return { signed: true, valid: true, issuer: getAddress(p.issuer) };
  } catch (e) {
    return { signed: true, valid: false, issuer: p.issuer, reason: `bad signature (${e.shortMessage || e.message})` };
  }
}
