// Audit OpenCBCT Planner's DICOM engine on the public dataset
//   Feng et al., "Adults' dental CBCT images dataset for detecting and classifying missing teeth",
//   Scientific Data 2026, ScienceDB doi:10.57760/sciencedb.26465 (CC BY 4.0).
// Cases are streamed from the remote ZIP with HTTP range requests and processed in memory only.
// Usage: node tools/audit-dataset.mjs <out.jsonl> <caseIds comma list> [keepDir keepIds]
import fs from 'node:fs'; import path from 'node:path';
import { listZip, fetchEntries } from './remote-zip.mjs';

const URL_ = 'https://download.scidb.cn/download?fileId=8e263f7b3391e011251970d5a86c8e2a&dataSetType=personal&fileName=Dataset_repaired.zip';
const SIZE = 23534221851;
const [, , OUT, IDS, KEEPDIR, KEEPIDS] = process.argv;
const keep = new Set((KEEPIDS || '').split(',').filter(Boolean));

// ---- load the app's own engine (same code the browser runs) ----
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];
const cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b));
const code = cut("const $ = s =>", '/* ---------------- State') +
  cut('/* =====================================================================\n   DICOM PARSER', '/* =====================================================================\n   LOADING') +
  cut('let SERIES', 'function setVolume') +
  cut('function makeSampler', '/* =====================================================================\n   ARCH CURVE') + `
let captured=null; function setVolume(v,w){ finishVolumeStats(v); captured={v,w}; }
return {parseDicom, extractFrames, buildVolume, makeSampler, get result(){return captured}};`;
const ENG = new Function('document', 'alert', code)({ querySelector: () => null }, () => { });

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];

function lpsToVol(v, p) { const d = [p[0] - v.origin[0], p[1] - v.origin[1], p[2] - v.origin[2]]; return [dot(d, v.rowDir), dot(d, v.colDir), dot(d, v.normal)]; }
function volToLps(v, q) { return [0, 1, 2].map(k => v.origin[k] + v.rowDir[k] * q[0] + v.colDir[k] * q[1] + v.normal[k] * q[2]); }

function boxStats(v, smp, c, size, thr) { // c,size in volume mm (axis-aligned box)
  let n = 0, bone = 0, tooth = 0, inside = 0; const st = Math.max(v.sx, 0.3);
  for (let x = c[0] - size[0] / 2; x <= c[0] + size[0] / 2; x += st)
    for (let y = c[1] - size[1] / 2; y <= c[1] + size[1] / 2; y += st)
      for (let z = c[2] - size[2] / 2; z <= c[2] + size[2] / 2; z += st) {
        n++; if (x < 0 || y < 0 || z < 0 || x > v.X || y > v.Y || z > v.Z) continue; inside++;
        const g = smp(x, y, z); if (g >= thr.bone) bone++; if (g >= thr.tooth) tooth++;
      }
  return { insideFrac: inside / n, boneFrac: bone / n, toothFrac: tooth / n };
}
// contiguous bone run along the vertical through (x,y), starting from the box centre; gaps <1 mm tolerated
function boneHeight(v, smp, c, thr) {
  const st = v.sz, run = dir => { let z = c[2], gap = 0, last = c[2]; while (z >= 0 && z <= v.Z) { if (smp(c[0], c[1], z) >= thr.bone) { last = z; gap = 0; } else if ((gap += st) > 1) break; z += dir * st; } return Math.abs(last - c[2]); };
  if (smp(c[0], c[1], c[2]) < thr.bone) return 0;
  return run(1) + run(-1);
}

async function auditCase(index, id) {
  const vendor = { K: 'Kavo', M: 'Meyer', N: 'Newtom' }[id[0]];
  const imgPfx = `Dataset/annotated/image/${vendor}/${id}/`, mskPfx = `Dataset/annotated/mask/${vendor}/${id}/`;
  const imgs = index.filter(e => e.name.startsWith(imgPfx) && !e.name.endsWith('/'));
  const msks = index.filter(e => e.name.startsWith(mskPfx) && e.name.endsWith('.json'));
  const R = { id, vendor, files: imgs.length, downloadMB: +(imgs.reduce((a, e) => a + e.csize, 0) / 1e6).toFixed(0) };
  const t0 = Date.now();
  const got = await fetchEntries(URL_, imgs);
  const masks = msks.length ? await fetchEntries(URL_, msks) : [];
  R.downloadS = +((Date.now() - t0) / 1000).toFixed(1);
  if (keep.has(id)) { const d = path.join(KEEPDIR, id); fs.mkdirSync(d, { recursive: true }); for (const g of got) fs.writeFileSync(path.join(d, path.basename(g.name)), g.data); for (const m of masks) fs.writeFileSync(path.join(d, path.basename(m.name)), m.data); }
  // --- M1 ingestion (app engine) ---
  const tL = Date.now(); const frames = []; const probs = {};
  for (const g of got) {
    try { const d = await ENG.parseDicom(g.data.buffer.slice(g.data.byteOffset, g.data.byteOffset + g.data.length)); if (d) frames.push(...ENG.extractFrames(d, g.name)); }
    catch (e) { const k = e.message === 'compressed' ? 'compressed:' + e.ts : e.message; probs[k] = (probs[k] || 0) + 1; }
  }
  R.framesRead = frames.length; R.problems = probs;
  if (!frames.length) { R.loaded = false; return R; }
  ENG.buildVolume(frames, []);
  const { v, w } = ENG.result;
  R.loaded = true; R.loadS = +((Date.now() - tL) / 1000).toFixed(1);
  R.ts = frames[0].ts; R.maker = frames[0].maker; R.bits = frames[0].bits;
  R.dims = [v.nx, v.ny, v.nz]; R.spacing = [v.sx, v.sy, v.sz].map(x => +x.toFixed(4)); R.extentMm = [v.X, v.Y, v.Z].map(x => +x.toFixed(1));
  R.volumeMB = +(v.data.byteLength / 1e6).toFixed(0); R.warnings = w; R.normal = v.normal.map(x => +x.toFixed(3));
  // --- M2 geometry integrity ---
  const f0 = frames[0];
  R.headerThickness = f0.thick ?? null; R.headerSBS = f0.sbs ?? null;
  R.spacingVsHeader = f0.sbs ? +(v.sz - f0.sbs).toFixed(4) : (f0.thick ? +(v.sz - f0.thick).toFixed(4) : null);
  R.isotropic = Math.abs(v.sx - v.sz) < 0.01 && Math.abs(v.sx - v.sy) < 0.01;
  R.greyRange = [v.min, v.max]; R.looksHU = v.hu;
  // thresholds from the volume's own histogram
  const samp = []; const step = Math.max(1, Math.floor(v.data.length / 2e6)); for (let i = 0; i < v.data.length; i += step) samp.push(v.data[i]); samp.sort((a, b) => a - b);
  // two-level Otsu: air | soft tissue | bone (vendor-agnostic); tooth = 99.5th percentile
  const otsu = a => { const lo = a[0], hi = a[a.length - 1], B = 256, h = new Float64Array(B); for (const x of a) h[Math.min(B - 1, Math.floor((x - lo) / (hi - lo + 1e-9) * B))]++;
    let tot = a.length, sum = 0; for (let i = 0; i < B; i++) sum += i * h[i]; let wB = 0, sB = 0, best = -1, bi = 0;
    for (let i = 0; i < B; i++) { wB += h[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * h[i]; const mB = sB / wB, mF = (sum - sB) / wF, bv = wB * wF * (mB - mF) ** 2; if (bv > best) { best = bv; bi = i; } }
    return lo + (bi + 1) / B * (hi - lo); };
  const t1 = otsu(samp), t2 = otsu(samp.filter(x => x > t1));
  const thr = { soft: +t1.toFixed(0), bone: +t2.toFixed(0), tooth: pct(samp, 0.995) }; R.thresholds = thr;
  const smp = ENG.makeSampler(v);
  // --- M3 agreement with 3D Slicer annotations (+ mirrored control) ---
  R.sites = [];
  for (const m of masks) {
    let mk; try { mk = JSON.parse(m.data.toString()).markups[0]; } catch { continue; }
    if (!mk || !mk.center) continue;
    let c = mk.center.slice(); if (mk.coordinateSystem === 'RAS') c = [-c[0], -c[1], c[2]];
    const cv = lpsToVol(v, c), size = mk.size;
    const rt = volToLps(v, cv), rtErr = Math.hypot(rt[0] - c[0], rt[1] - c[1], rt[2] - c[2]);
    const s = boxStats(v, smp, cv, size, thr);
    // control: the classic bug — reading Slicer's LPS point as if it were RAS (x,y negated)
    const wrong = lpsToVol(v, [-c[0], -c[1], c[2]]);
    const sm = boxStats(v, smp, wrong, size, thr);
    const region = (m.name.match(/_R0(\d)/) || [])[1];
    R.sites.push({ file: path.basename(m.name), region: { 1: 'max-ant', 2: 'mand-ant', 3: 'max-post', 4: 'mand-post' }[region],
      centerVolMm: cv.map(x => +x.toFixed(1)), sizeMm: size.map(x => +x.toFixed(1)), roundTripErrMm: +rtErr.toExponential(2),
      inside: s.insideFrac, boneFrac: +s.boneFrac.toFixed(3), toothFrac: +s.toothFrac.toFixed(4),
      wrongInside: +sm.insideFrac.toFixed(3), wrongBoneFrac: +sm.boneFrac.toFixed(3) });
  }
  return R;
}

const INDEX_PATH = process.env.INDEX_PATH || path.join(path.dirname(OUT), 'zipindex.json');
if (!fs.existsSync(INDEX_PATH)) { console.log('reading remote ZIP index (~6 MB)…'); fs.writeFileSync(INDEX_PATH, JSON.stringify(await listZip(URL_, SIZE))); }
const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
const ids = IDS.split(',');
let next = 0;
async function worker() {
  while (next < ids.length) {
    const id = ids[next++];
    try { const r = await auditCase(index, id); fs.appendFileSync(OUT, JSON.stringify(r) + '\n'); console.log(new Date().toISOString().slice(11, 19), id, r.loaded ? `ok ${r.dims} ${r.downloadS}s` : 'FAILED', JSON.stringify(r.problems)); }
    catch (e) { fs.appendFileSync(OUT, JSON.stringify({ id, error: String(e.message || e) }) + '\n'); console.log(id, 'ERROR', e.message); }
    if (global.gc) global.gc();
  }
}
await Promise.all([worker(), worker(), worker()]);
console.log('DONE');
