// Train the small canal classifier used by "Suggest nerve path" (SUG_CANAL_MODEL in index.html).
// Data: PMCanalSeg (Li et al., Harvard Dataverse doi:10.7910/DVN/RTIGTP, CC0 1.0), cached with
//   node tools/validate-nerve.mjs make-cache <dir> <patients>
// Features are computed by the app's own code (sugCanalBox + sugCanalFeatures) in the same box the app uses
// (the two canal ends + 15 mm), so training and use see identical inputs.
//   node tools/train-canal.mjs <trainCacheDir> <patients|all> <valCacheDir> <patients|all> > model.json
import fs from 'node:fs'; import path from 'node:path';
import { loadEngine } from './app-engine.mjs';
const E = loadEngine(), NF = E.SUG_NF;
const [, , TDIR, TIDS, VDIR, VIDS] = process.argv;
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const list = (dir, ids) => ids === 'all' ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : ids.split(',');

function loadCase(dir, pid) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, pid + '.json'))), b = fs.readFileSync(path.join(dir, pid + '.bin')), mask = fs.readFileSync(path.join(dir, pid + '.mask'));
  const F = m.full, f = m.f, sx = F.sx * f[0], sy = F.sy * f[1], sz = F.sz * f[2], vol = { ...F, otsu: m.otsu, boneThr: m.boneThr };
  Object.defineProperty(vol, '_ds', { value: { target: 0.5, f, nx: m.cn[0], ny: m.cn[1], nz: m.cn[2], sx, sy, sz, data: new Int16Array(b.buffer, b.byteOffset, b.length / 2),
    ox: (f[0] - 1) / 2 * F.sx + m.lo[0] * sx, oy: (f[1] - 1) / 2 * F.sy + m.lo[1] * sy, oz: (f[2] - 1) / 2 * F.sz + m.lo[2] * sz } });
  return { vol, mask, cn: m.cn, canals: m.canals };
}
// samples from one canal box: all canal voxels (capped), near-miss voxels 1-6 mm away, random box voxels
function samples(dir, pid, cap = 2500) {
  const { vol, mask, cn, canals } = loadCase(dir, pid), X = [], Y = [];
  for (const c of canals) {
    const ends = [c.pts[0], c.pts[c.pts.length - 1]], B = E.sugCanalBox(vol, ends, 15); if (!B) continue;
    const Fe = E.sugCanalFeatures(B), n = B.raw.length, lab = new Uint8Array(n), pos = [];
    for (let k = 0; k < B.nz; k++) for (let j = 0; j < B.ny; j++) for (let i = 0; i < B.nx; i++) {
      const gi = i + B.lo[0], gj = j + B.lo[1], gk = k + B.lo[2], q = (k * B.ny + j) * B.nx + i;
      if (mask[(gk * cn[1] + gj) * cn[0] + gi]) { lab[q] = 1; pos.push(q); } }
    const add = (q, y) => { X.push(Fe.subarray(q * NF, q * NF + NF).slice()); Y.push(y); };
    for (let t = 0; t < Math.min(cap, pos.length); t++) add(pos[Math.floor(rnd() * pos.length)], 1);
    let near = 0; for (let t = 0; t < cap * 20 && near < cap; t++) { const q = pos[Math.floor(rnd() * pos.length)], r = 1 + 5 * rnd(), th = 2 * Math.PI * rnd(), ph = Math.acos(2 * rnd() - 1);
      const i = (q % B.nx) + Math.round(r * Math.sin(ph) * Math.cos(th) / B.sp[0]), j = (((q / B.nx) | 0) % B.ny) + Math.round(r * Math.sin(ph) * Math.sin(th) / B.sp[1]), k = ((q / (B.nx * B.ny)) | 0) + Math.round(r * Math.cos(ph) / B.sp[2]);
      if (i < 0 || j < 0 || k < 0 || i >= B.nx || j >= B.ny || k >= B.nz) continue; const r2 = (k * B.ny + j) * B.nx + i; if (lab[r2]) continue; add(r2, 0); near++; }
    for (let t = 0; t < cap; t++) { const q = Math.floor(rnd() * n); if (!lab[q]) add(q, 0); }
  }
  return { X, Y };
}
function gather(dir, ids) { const X = [], Y = []; for (const pid of ids) { const s = samples(dir, pid); X.push(...s.X); Y.push(...s.Y); process.stderr.write(`${pid}: ${s.Y.length} samples\n`); } return { X, Y }; }
const T = gather(TDIR, list(TDIR, TIDS)), V = gather(VDIR, list(VDIR, VIDS));
const mu = new Array(NF).fill(0), sd = new Array(NF).fill(0);
for (const x of T.X) for (let k = 0; k < NF; k++) mu[k] += x[k] / T.X.length;
for (const x of T.X) for (let k = 0; k < NF; k++) sd[k] += (x[k] - mu[k]) ** 2 / T.X.length;
for (let k = 0; k < NF; k++) sd[k] = Math.sqrt(sd[k]) || 1;
const std = X => X.map(x => x.map((v, k) => (v - mu[k]) / sd[k]));
const Xs = std(T.X), Vs = std(V.X), H = +(process.env.HIDDEN || 12);
const P = { w1: Array.from({ length: H * NF }, () => (rnd() - 0.5) * 0.6), b1: new Array(H).fill(0), w2: Array.from({ length: H }, () => (rnd() - 0.5) * 0.6), b2: 0 };
const fwd = (x, h) => { for (let u = 0; u < H; u++) { let z = P.b1[u]; for (let k = 0; k < NF; k++) z += P.w1[u * NF + k] * x[k]; h[u] = Math.tanh(z); } let z = P.b2; for (let u = 0; u < H; u++) z += P.w2[u] * h[u]; return 1 / (1 + Math.exp(-z)); };
const npos = T.Y.filter(y => y).length, wpos = (T.Y.length - npos) / npos; // class balance
const keys = ['w1', 'b1', 'w2'], m1 = {}, m2 = {}; for (const k of keys) { m1[k] = P[k].map(() => 0); m2[k] = P[k].map(() => 0); } let mb1 = 0, mb2 = 0, step = 0;
const evalSet = (X, Y) => { const h = new Float64Array(H); let loss = 0, tp = 0, fp = 0, fn = 0; for (let i = 0; i < X.length; i++) { const p = fwd(X[i], h), y = Y[i]; loss -= (y ? wpos * Math.log(p + 1e-9) : Math.log(1 - p + 1e-9)); if (p > 0.5 && y) tp++; else if (p > 0.5) fp++; else if (y) fn++; } return { loss: loss / X.length, recall: tp / (tp + fn), precision: tp / (tp + fp) }; };
const idx = [...T.Y.keys()], BS = 256, lr = 0.003, h = new Float64Array(H);
for (let ep = 0; ep < 25; ep++) {
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  for (let b = 0; b < idx.length; b += BS) {
    const g = { w1: new Float64Array(H * NF), b1: new Float64Array(H), w2: new Float64Array(H) }; let gb2 = 0; const m = Math.min(BS, idx.length - b);
    for (let t = b; t < b + m; t++) { const x = Xs[idx[t]], y = T.Y[idx[t]], p = fwd(x, h), wt = y ? wpos : 1, dz = wt * (p - y) / m; gb2 += dz;
      for (let u = 0; u < H; u++) { g.w2[u] += dz * h[u]; const dh = dz * P.w2[u] * (1 - h[u] * h[u]); g.b1[u] += dh; for (let k = 0; k < NF; k++) g.w1[u * NF + k] += dh * x[k]; } }
    step++; const c1 = 1 - 0.9 ** step, c2 = 1 - 0.999 ** step;
    for (const k of keys) for (let i = 0; i < P[k].length; i++) { m1[k][i] = 0.9 * m1[k][i] + 0.1 * g[k][i]; m2[k][i] = 0.999 * m2[k][i] + 0.001 * g[k][i] ** 2; P[k][i] -= lr * (m1[k][i] / c1) / (Math.sqrt(m2[k][i] / c2) + 1e-8); }
    mb1 = 0.9 * mb1 + 0.1 * gb2; mb2 = 0.999 * mb2 + 0.001 * gb2 * gb2; P.b2 -= lr * (mb1 / c1) / (Math.sqrt(mb2 / c2) + 1e-8);
  }
  if (ep % 5 === 4) process.stderr.write(`epoch ${ep + 1} train ${JSON.stringify(evalSet(Xs, T.Y))} val ${JSON.stringify(evalSet(Vs, V.Y))}\n`);
}
const r = a => a.map(x => +x.toPrecision(5));
console.log(JSON.stringify({ nf: NF, hidden: H, mu: r(mu), sd: r(sd), w1: r(P.w1), b1: r(P.b1), w2: r(P.w2), b2: +P.b2.toPrecision(5),
  trained: { data: 'PMCanalSeg (doi:10.7910/DVN/RTIGTP, CC0)', patients: list(TDIR, TIDS).length, samples: T.Y.length, val: evalSet(Vs, V.Y) } }));
