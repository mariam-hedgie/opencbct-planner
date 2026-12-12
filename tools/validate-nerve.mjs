// Validate "Suggest nerve path" against expert mandibular-canal labels in the public PMCanalSeg dataset:
//   Li G., Lu Y., Wu G., Wang L., Ma R. "PMCanalSeg: A dataset for automatic segmentation of the pterygopalatine and
//   mandibular canals from 3D CBCT images". Harvard Dataverse, doi:10.7910/DVN/RTIGTP (CC0 1.0); Scientific Data 2026.
// Uses the full CBCT ("skull/<patient>/image.nii.gz") and the mandibular-canal mask ("lower/<patient>/label.nii.gz").
//
//   node tools/validate-nerve.mjs make-cache <dir> <patients e.g. Patient_001,Patient_007>
//        streams each scan into memory (no full scan is written to disk), runs the app's own volume statistics and
//        0.5 mm downsampling, and keeps only a crop around the canals + the expert centrelines. Delete <dir> afterwards.
//   node tools/validate-nerve.mjs cache <dir> <patients|all> [out.jsonl]
//        simulated user: clicks at the two ends of each expert canal (exact, and with 1 mm random click error),
//        then compares the suggested path with the expert centreline.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { loadEngine } from './app-engine.mjs';
const E = loadEngine();
const [, , MODE, DIR, IDS, OUT] = process.argv;
const API = 'https://dataverse.harvard.edu/api';
const DOI = 'doi:10.7910/DVN/RTIGTP';

function readNii(gz) {
  const b = zlib.gunzipSync(gz, { maxOutputLength: 2 ** 32 }), le = b.readInt32LE(0) === 348, r = (f, o) => le ? b[`read${f}LE`](o) : b[`read${f}BE`](o);
  const dim = [1, 2, 3].map(i => r('Int16', 40 + 2 * i)), dt = r('Int16', 70), bp = r('Int16', 72), pix = [1, 2, 3].map(i => r('Float', 76 + 4 * i)), vo = Math.round(r('Float', 108));
  const slope = r('Float', 112) || 1, inter = r('Float', 116) || 0;
  const T = { 2: Uint8Array, 4: Int16Array, 8: Int32Array, 16: Float32Array, 64: Float64Array, 256: Int8Array, 512: Uint16Array }[dt];
  if (!T) throw new Error('NIfTI datatype ' + dt);
  const n = dim[0] * dim[1] * dim[2], off = b.byteOffset + vo;
  const src = off % T.BYTES_PER_ELEMENT === 0 ? new T(b.buffer, off, n) : new T(b.buffer.slice(off, off + n * bp / 8));
  if (T === Int16Array && slope === 1 && inter === 0) return { dim, pix, arr: src };
  const arr = T === Uint8Array ? src : new Int16Array(n); // grey values -> int16 (labels stay uint8)
  if (arr !== src) for (let i = 0; i < n; i++) arr[i] = Math.round(src[i] * slope + inter);
  return { dim, pix, arr };
}
async function get(id) { for (let a = 0; a < 4; a++) { try { const r = await fetch(`${API}/access/datafile/${id}`); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (a === 3) throw e; await new Promise(r => setTimeout(r, 3000)); } } }

// expert centreline of one canal: geodesic ordering inside the mask, 1 mm bins -> centroids (mm)
function centreline(vox, sp) {
  const key = v => v[0] + ',' + v[1] + ',' + v[2], set = new Map(vox.map((v, i) => [key(v), i]));
  const bfs = s => { const d = new Float64Array(vox.length).fill(Infinity); d[s] = 0; const q = [s]; // 26-neighbour, metric steps
    for (let h = 0; h < q.length; h++) { const v = vox[q[h]]; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b && !c) continue;
      const j = set.get(key([v[0] + a, v[1] + b, v[2] + c])); if (j == null) continue; const nd = d[q[h]] + Math.hypot(a * sp[0], b * sp[1], c * sp[2]); if (nd < d[j]) { d[j] = nd; q.push(j); } } }
    return d; };
  let d = bfs(0), far = 0; d.forEach((x, i) => { if (isFinite(x) && x > d[far]) far = i; });
  d = bfs(far); const L = Math.max(...[...d].filter(isFinite)), bins = [];
  vox.forEach((v, i) => { if (!isFinite(d[i])) return; const b = Math.floor(d[i]); (bins[b] = bins[b] || [0, 0, 0, 0]); bins[b][0] += v[0] * sp[0]; bins[b][1] += v[1] * sp[1]; bins[b][2] += v[2] * sp[2]; bins[b][3]++; });
  return { lengthMm: L, pts: bins.filter(Boolean).map(b => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]) };
}

if (MODE === 'make-cache') {
  fs.mkdirSync(DIR, { recursive: true });
  const meta = await (await fetch(`${API}/datasets/:persistentId/?persistentId=${DOI}`)).json();
  const files = meta.data.latestVersion.files, fid = (dirl, name) => (files.find(f => f.directoryLabel === dirl && f.dataFile.filename === name) || {}).dataFile;
  for (const pid of IDS.split(',')) {
    if (fs.existsSync(path.join(DIR, pid + '.json'))) continue;
    const t0 = Date.now(), fi = fid('skull/' + pid, 'image.nii.gz'), fl = fid('lower/' + pid, 'label.nii.gz');
    if (!fi || !fl) { console.log(pid, 'missing files'); continue; }
    const im = readNii(await get(fi.id)), lb = readNii(await get(fl.id));
    if (im.dim.join() !== lb.dim.join()) { console.log(pid, 'grid mismatch', im.dim, lb.dim); continue; }
    const [nx, ny, nz] = im.dim, data = im.arr instanceof Int16Array ? im.arr : Int16Array.from(im.arr);
    const vol = { nx, ny, nz, sx: im.pix[0], sy: im.pix[1], sz: im.pix[2], data, origin: [0, 0, 0], rowDir: [1, 0, 0], colDir: [0, 1, 0], normal: [0, 0, 1] };
    E.finishVolumeStats(vol); const ds = E.dsVolume(vol);
    // canals = the two largest 26-connected components of the label
    const L = lb.arr, nxy = nx * ny, seen = new Uint8Array(L.length), comps = [];
    for (let q = 0; q < L.length; q++) { if (!L[q] || seen[q]) continue; const st = [q], vox = []; seen[q] = 1;
      while (st.length) { const p = st.pop(), i = p % nx, j = ((p / nx) | 0) % ny, k = (p / nxy) | 0; vox.push([i, j, k]);
        for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b, kk = k + c; if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue; const r = kk * nxy + jj * nx + ii; if (L[r] && !seen[r]) { seen[r] = 1; st.push(r); } } }
      comps.push(vox); }
    comps.sort((a, b) => b.length - a.length);
    const canals = comps.slice(0, 2).filter(c => c.length > 500).map(c => ({ voxels: c.length, ...centreline(c, [vol.sx, vol.sy, vol.sz]) }));
    // crop of the 0.5 mm copy: label bounding box + 25 mm; plus the label max-pooled onto that grid
    let bb = [Infinity, Infinity, Infinity, -1, -1, -1]; for (const c of comps.slice(0, 2)) for (const v of c) for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], v[k]); bb[k + 3] = Math.max(bb[k + 3], v[k]); }
    const lo = [0, 1, 2].map(k => Math.max(0, Math.floor(bb[k] / ds.f[k] - 25 / [ds.sx, ds.sy, ds.sz][k]))), hi = [0, 1, 2].map(k => Math.min([ds.nx, ds.ny, ds.nz][k] - 1, Math.ceil(bb[k + 3] / ds.f[k] + 25 / [ds.sx, ds.sy, ds.sz][k])));
    const cn = [0, 1, 2].map(k => hi[k] - lo[k] + 1), crop = new Int16Array(cn[0] * cn[1] * cn[2]), mask = new Uint8Array(crop.length);
    for (let k = 0; k < cn[2]; k++) for (let j = 0; j < cn[1]; j++) for (let i = 0; i < cn[0]; i++) crop[(k * cn[1] + j) * cn[0] + i] = ds.data[((k + lo[2]) * ds.ny + j + lo[1]) * ds.nx + i + lo[0]];
    for (const c of comps.slice(0, 2)) for (const v of c) { const i = Math.floor(v[0] / ds.f[0]) - lo[0], j = Math.floor(v[1] / ds.f[1]) - lo[1], k = Math.floor(v[2] / ds.f[2]) - lo[2]; if (i >= 0 && j >= 0 && k >= 0 && i < cn[0] && j < cn[1] && k < cn[2]) mask[(k * cn[1] + j) * cn[0] + i] = 1; }
    fs.writeFileSync(path.join(DIR, pid + '.bin'), Buffer.from(crop.buffer)); fs.writeFileSync(path.join(DIR, pid + '.mask'), mask);
    fs.writeFileSync(path.join(DIR, pid + '.json'), JSON.stringify({ pid, full: { nx, ny, nz, sx: vol.sx, sy: vol.sy, sz: vol.sz }, f: ds.f, lo, cn, otsu: vol.otsu, boneThr: vol.boneThr, min: vol.min, max: vol.max, canals }));
    console.log(pid, 'cached', ((Date.now() - t0) / 1000).toFixed(0) + 's', 'canals', canals.map(c => c.lengthMm.toFixed(0) + 'mm/' + c.voxels).join(' '), 'crop', cn.join('x'));
    if (global.gc) global.gc();
  }
  process.exit(0);
}

// ---- evaluate ----
function loadCase(pid) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, pid + '.json'))), b = fs.readFileSync(path.join(DIR, pid + '.bin')), mask = fs.readFileSync(path.join(DIR, pid + '.mask'));
  const F = m.full, f = m.f, vol = { ...F, otsu: m.otsu, boneThr: m.boneThr, min: m.min, max: m.max };
  const sx = F.sx * f[0], sy = F.sy * f[1], sz = F.sz * f[2];
  const ds = { target: 0.5, f, nx: m.cn[0], ny: m.cn[1], nz: m.cn[2], sx, sy, sz, data: new Int16Array(b.buffer, b.byteOffset, b.length / 2),
    ox: (f[0] - 1) / 2 * F.sx + m.lo[0] * sx, oy: (f[1] - 1) / 2 * F.sy + m.lo[1] * sy, oz: (f[2] - 1) / 2 * F.sz + m.lo[2] * sz };
  Object.defineProperty(vol, '_ds', { value: ds, writable: true });
  const inMask = p => { const i = Math.floor(p[0] / F.sx / f[0]) - m.lo[0], j = Math.floor(p[1] / F.sy / f[1]) - m.lo[1], k = Math.floor(p[2] / F.sz / f[2]) - m.lo[2];
    return i >= 0 && j >= 0 && k >= 0 && i < m.cn[0] && j < m.cn[1] && k < m.cn[2] && mask[(k * m.cn[1] + j) * m.cn[0] + i] === 1; };
  return { vol, canals: m.canals, inMask };
}
const segD = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1; let t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
const polyD = (p, P) => { let m = Infinity; for (let i = 1; i < P.length; i++) m = Math.min(m, segD(p, P[i - 1], P[i])); return m; };
const densify = (P, st = 0.25) => { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / st)); for (let t = 1; t <= n; t++) o.push([0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t / n)); } return o; };
function compare(path, gt, inMask) { // path, gt: polylines (mm)
  const A = densify(path), B = densify(gt), dA = A.map(p => polyD(p, gt)), dB = B.map(p => polyD(p, path)), all = [...dA, ...dB].sort((x, y) => x - y);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  return { meanMm: +mean(dA).toFixed(2), symMeanMm: +((mean(dA) + mean(dB)) / 2).toFixed(2), hd95Mm: +all[Math.floor(0.95 * (all.length - 1))].toFixed(2), hdMm: +all[all.length - 1].toFixed(2),
    within1mm: +(dA.filter(x => x <= 1).length / dA.length).toFixed(3), within2mm: +(dA.filter(x => x <= 2).length / dA.length).toFixed(3), inMask: +(A.filter(inMask).length / A.length).toFixed(3) };
}
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const jitter = (p, s) => p.map(x => x + s * gauss() / Math.sqrt(3)); // ~s mm RMS 3D click error
const ids = IDS === 'all' ? fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort() : IDS.split(',');
const VARIANTS = (process.env.VARIANTS || 'exact,click1mm,mid,classical,straight').split(',');
const MODEL = process.env.MODEL ? JSON.parse(fs.readFileSync(process.env.MODEL, 'utf8')) : undefined; // default: the model inside index.html
// resumable: rows already in OUT are kept and skipped; each new row is appended as soon as it is done
const rows = OUT && fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const done = new Set(rows.map(r => r.pid + '|' + r.canal + '|' + r.variant));
for (const pid of ids) {
  if (!fs.existsSync(path.join(DIR, pid + '.json'))) { console.error(pid + ': not cached, skipped'); continue; }
  const { vol, canals, inMask } = loadCase(pid);
  canals.forEach((c, ci) => {
    const gt = c.pts, ends = [gt[0], gt[gt.length - 1]];
    for (const vname of VARIANTS) {
      if (done.has(pid + '|' + ci + '|' + vname)) continue;
      let clicks = ends, opt = {};
      if (vname === 'click1mm') { seed = 12345 + 1000 * +pid.replace(/\D/g, '') + ci; clicks = ends.map(p => jitter(p, 1)); } // seeded per canal, so a resumed run gives the same clicks
      if (vname === 'mid') clicks = [ends[0], gt[gt.length >> 1], ends[1]];
      if (MODEL !== undefined) opt.model = MODEL;
      if (vname === 'classical') opt = { classical: true };
      const t0 = Date.now(), r = vname === 'straight' ? { pts: clicks } : E.suggestNerve(vol, clicks, opt), ms = Date.now() - t0;
      const row = { pid, canal: ci, gtLengthMm: +c.lengthMm.toFixed(1), variant: vname, ok: !!r, learned: r ? !!r.learned : null, ms, ...(r ? compare(r.dense || r.pts, gt, inMask) : {}) };
      rows.push(row); console.log(JSON.stringify(row)); if (OUT) fs.appendFileSync(OUT, JSON.stringify(row) + '\n');
    }
  });
}
const med = a => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; }, mean = a => a.reduce((s, x) => s + x, 0) / a.length;
for (const v of VARIANTS) { const rs = rows.filter(r => r.variant === v && r.ok);
  console.log(`${v.padEnd(9)} n=${rs.length}/${rows.filter(r => r.variant === v).length}  mean dist ${mean(rs.map(r => r.meanMm)).toFixed(2)} (median ${med(rs.map(r => r.meanMm)).toFixed(2)}) mm · sym ${mean(rs.map(r => r.symMeanMm)).toFixed(2)} · HD95 ${mean(rs.map(r => r.hd95Mm)).toFixed(2)} (median ${med(rs.map(r => r.hd95Mm)).toFixed(2)}) · HD ${mean(rs.map(r => r.hdMm)).toFixed(2)} · ≤1mm ${(100 * mean(rs.map(r => r.within1mm))).toFixed(0)}% · ≤2mm ${(100 * mean(rs.map(r => r.within2mm))).toFixed(0)}% · in canal ${(100 * mean(rs.map(r => r.inMask))).toFixed(0)}%`); }
