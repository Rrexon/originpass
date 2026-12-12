// Reads TAR checksums straight from the TAR smart contract on the chain via JSON-RPC eth_call.
// ABI taken from github.com/compellio/DCAP.Web Contracts/ContractDefinition/DCAPv2Definition.cs
// and the ITAR.sol interface embedded in Contracts/TARContract.cs.
const { Interface } = require('ethers');

const TAR_ABI = [
  'function getChecksum(uint256 version) view returns (bytes32)',
  'function totalVersions() view returns (uint256)',
  'function hasChecksum(bytes32 checksum) view returns (bool)',
  'function dataUri(uint256 version) view returns (string)',
  'function owner() view returns (address)',
];
const iface = new Interface(TAR_ABI);

let rpcId = 1;
async function rpc(rpcUrl, method, params) {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: rpcId++, method, params }),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`RPC error: ${body.error.message || JSON.stringify(body.error)}`);
  return body.result;
}

/** urn:tar:eip155.31337:<address> -> { chainId, address } */
function parseTarId(tarId) {
  const m = /^urn:tar:eip155\.(\d+):(?:0x)?([0-9a-fA-F]{40})$/.exec(String(tarId || '').trim());
  if (!m) throw new Error(`Not a TAR id on an EVM chain: ${tarId}`);
  return { chainId: Number(m[1]), address: '0x' + m[2] };
}

async function call(rpcUrl, address, fn, args = []) {
  const data = iface.encodeFunctionData(fn, args);
  const raw = await rpc(rpcUrl, 'eth_call', [{ to: address, data }, 'latest']);
  return { raw, data, decoded: iface.decodeFunctionResult(fn, raw) };
}

async function getChecksum(rpcUrl, address, version) {
  const r = await call(rpcUrl, address, 'getChecksum', [version]);
  return { checksum: String(r.decoded[0]).toLowerCase(), calldata: r.data };
}

/**
 * Checksum for a Registry version number. Verified empirically against the running stack:
 * the Registry numbers versions from 1, the contract stores them from index 0
 * (getChecksum(0) == Registry version 1; getChecksum(totalVersions()) reverts 'TAR: version does not exist').
 */
async function getChecksumForRegistryVersion(rpcUrl, address, registryVersion) {
  const r = await getChecksum(rpcUrl, address, registryVersion - 1);
  return { ...r, contractIndex: registryVersion - 1 };
}

async function totalVersions(rpcUrl, address) {
  const r = await call(rpcUrl, address, 'totalVersions');
  return Number(r.decoded[0]);
}

async function chainId(rpcUrl) {
  return parseInt(await rpc(rpcUrl, 'eth_chainId', []), 16);
}

module.exports = { TAR_ABI, rpc, parseTarId, getChecksum, getChecksumForRegistryVersion, totalVersions, chainId, call };
