// Content fingerprint of an asset pack folder: SHA-256 over the sorted "relative/path:sha256(file)" lines.
// Used to pin approved, not-yet-committed packs in asset-library/ (scripts/verify/approved-packs.json).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function packFingerprint(dir) {
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name !== '.DS_Store' && files.push(path.join(d, e.name))));
  walk(dir);
  const lines = files
    .map((f) => `${path.relative(dir, f).split(path.sep).join('/')}:${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')}`)
    .sort();
  return { files: lines.length, sha256: crypto.createHash('sha256').update(lines.join('\n')).digest('hex') };
}
