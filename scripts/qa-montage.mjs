#!/usr/bin/env node
// Task 015: compact contact sheet from same-size screenshots (box-downscale by `k`, `cols` per row). No dependencies.
//   node scripts/qa-montage.mjs <out.png> <k> <cols> <in1.png> <in2.png> ...
import { readPng, writePng } from './lib/png.mjs';

const [outFile, kArg, colsArg, ...files] = process.argv.slice(2);
const k = Number(kArg), cols = Number(colsArg);
const imgs = files.map((f) => readPng(f));
const tw = Math.floor(Math.max(...imgs.map((i) => i.width)) / k), th = Math.floor(Math.max(...imgs.map((i) => i.height)) / k);
const rows = Math.ceil(imgs.length / cols);
const W = cols * tw, H = rows * th, data = Buffer.alloc(W * H * 4, 255);
imgs.forEach((img, n) => {
  const ox = (n % cols) * tw, oy = Math.floor(n / cols) * th;
  for (let y = 0; y < Math.floor(img.height / k); y++)
    for (let x = 0; x < Math.floor(img.width / k); x++)
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += img.data[((y * k + dy) * img.width + x * k + dx) * 4 + c];
        data[((oy + y) * W + ox + x) * 4 + c] = s / (k * k);
      }
  for (let x = 0; x < tw; x++) for (const y of [oy, oy + th - 1]) data.set([0, 0, 0, 255], (y * W + ox + x) * 4);
});
writePng(outFile, { width: W, height: H, data });
console.log(outFile, W, H);
