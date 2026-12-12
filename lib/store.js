// Tiny JSON-file store for the manufacturer's list of passports and the profile TAR id.
// The Registry is the source of truth for passport content; this file only remembers which ids we created.
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.OP_DATA_DIR || path.join(__dirname, '..', 'data');
const PASSPORTS = path.join(DATA_DIR, 'passports.json');
const PROFILE = path.join(DATA_DIR, 'profile.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}
function writeJson(file, value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

const listPassports = () => readJson(PASSPORTS, []);
const savePassports = (items) => writeJson(PASSPORTS, items);

function upsertPassport(entry) {
  const items = listPassports();
  const i = items.findIndex((x) => x.id === entry.id);
  if (i >= 0) items[i] = { ...items[i], ...entry };
  else items.unshift(entry);
  savePassports(items);
  return entry;
}

const getProfile = () => readJson(PROFILE, null);
const saveProfile = (p) => writeJson(PROFILE, p);

module.exports = { listPassports, savePassports, upsertPassport, getProfile, saveProfile };
