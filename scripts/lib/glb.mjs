// Minimal GLB reader for offline analysis (JSON chunk + typed accessor access). Read-only.
import fs from 'node:fs';

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READERS = {
  5126: [4, (b, o) => b.readFloatLE(o)],
  5123: [2, (b, o, n) => (n ? b.readUInt16LE(o) / 65535 : b.readUInt16LE(o))],
  5121: [1, (b, o, n) => (n ? b.readUInt8(o) / 255 : b.readUInt8(o))],
  5125: [4, (b, o) => b.readUInt32LE(o)],
};

export function readGlb(file) {
  const b = fs.readFileSync(file);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.toString('utf8', 20, 20 + jsonLen));
  const binStart = 20 + jsonLen + 8;
  const bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jsonLen));
  /** Returns accessor values as an array of tuples. */
  const accessor = (index) => {
    const a = json.accessors[index];
    const view = json.bufferViews[a.bufferView];
    const [size, read] = READERS[a.componentType];
    const n = COMPONENTS[a.type];
    const stride = view.byteStride ?? size * n;
    const base = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = [];
    for (let i = 0; i < a.count; i++) {
      const t = [];
      for (let k = 0; k < n; k++) t.push(read(bin, base + i * stride + k * size, a.normalized));
      out.push(t);
    }
    return out;
  };
  return { json, accessor };
}
