// Validate "Suggest arch" against expert missing-tooth annotations (3D Slicer ROIs) in the public dataset
//   Feng et al., Scientific Data 2026, doi:10.57760/sciencedb.26465 (CC BY 4.0).
// For every annotated site: the in-plane (axial) distance from the ROI centre to the suggested arch curve,
// exactly as the app builds it (suggestArch -> 9 control points -> rebuildArch spline).
//
//   node tools/validate-arch.mjs cache <dir> <ids|all> [out.jsonl]   # downsampled cases from --make-cache (fast, re-runnable)
//   node tools/validate-arch.mjs make-cache <dir> <ids>               # stream cases (HTTP range), keep only the 0.5 mm copy the
//                                                                     # suggester uses + the ROI centres; delete the dir afterwards
// The cache holds exactly what suggestArch reads (dsVolume output + the volume's grey-level statistics), so cached and
// streamed runs give identical suggestions.
import fs from 'node:fs'; import path from 'node:path';
import { loadEngine } from './app-engine.mjs';
const E = loadEngine();
const [, , MODE, DIR, IDS, OUT] = process.argv;
const URL_ = 'https://download.scidb.cn/download?fileId=8e263f7b3391e011251970d5a86c8e2a&dataSetType=personal&fileName=Dataset_repaired.zip';
const SIZE = 23534221851;
const REGION = { 1: 'max-ant', 2: 'mand-ant', 3: 'max-post', 4: 'mand-post' };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lpsToVol = (v, p) => { const d = [p[0] - v.origin[0], p[1] - v.origin[1], p[2] - v.origin[2]]; return [dot(d, v.rowDir), dot(d, v.colDir), dot(d, v.normal)]; };

if (MODE === 'make-cache') {
  const { listZip, fetchEntries } = await import('./remote-zip.mjs');
  fs.mkdirSync(DIR, { recursive: true });
  const IP = path.join(DIR, 'zipindex.json');
  if (!fs.existsSync(IP)) fs.writeFileSync(IP, JSON.stringify(await listZip(URL_, SIZE)));
  const index = JSON.parse(fs.readFileSync(IP, 'utf8'));
  for (const id of IDS.split(',')) {
    if (fs.existsSync(path.join(DIR, id + '.json'))) continue;
    const vendor = { K: 'Kavo', M: 'Meyer', N: 'Newtom' }[id[0]];
    const imgs = index.filter(e => e.name.startsWith(`Dataset/annotated/image/${vendor}/${id}/`) && !e.name.endsWith('/'));
    const msks = index.filter(e => e.name.startsWith(`Dataset/annotated/mask/${vendor}/${id}/`) && e.name.endsWith('.json'));
    const got = await fetchEntries(URL_, imgs), masks = await fetchEntries(URL_, msks), frames = [];
    for (const g of got) { try { const d = await E.parseDicom(g.data.buffer.slice(g.data.byteOffset, g.data.byteOffset + g.data.length)); if (d) frames.push(...E.extractFrames(d, g.name)); } catch (e) { } }
    E.buildVolume(frames, []); const { v } = E.result; const ds = E.dsVolume(v);
    const sites = [];
    for (const m of masks) { let mk; try { mk = JSON.parse(m.data.toString()).markups[0]; } catch { continue; } if (!mk || !mk.center) continue;
      let c = mk.center.slice(); if (mk.coordinateSystem === 'RAS') c = [-c[0], -c[1], c[2]];
      sites.push({ file: path.basename(m.name), region: REGION[(m.name.match(/_R0(\d)/) || [])[1]], c: lpsToVol(v, c), size: mk.size }); }
    fs.writeFileSync(path.join(DIR, id + '.bin'), Buffer.from(ds.data.buffer));
    fs.writeFileSync(path.join(DIR, id + '.json'), JSON.stringify({ id, nx: ds.nx, ny: ds.ny, nz: ds.nz, f: ds.f, full: { nx: v.nx, ny: v.ny, nz: v.nz, sx: v.sx, sy: v.sy, sz: v.sz }, otsu: v.otsu, boneThr: v.boneThr, sites }));
    console.log(id, 'cached', sites.length, 'sites');
  }
  process.exit(0);
}

// ---- evaluate from cache ----
function loadCase(id) {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'))), b = fs.readFileSync(path.join(DIR, id + '.bin'));
  const F = m.full, vol = { ...F, otsu: m.otsu, boneThr: m.boneThr, X: (F.nx - 1) * F.sx, Y: (F.ny - 1) * F.sy, Z: (F.nz - 1) * F.sz };
  vol.ps = Math.max(Math.min(F.sx, F.sy, F.sz), Math.max(vol.X, vol.Y, vol.Z) / 900);
  const f = m.f, ds = { target: 0.5, f, nx: m.nx, ny: m.ny, nz: m.nz, sx: F.sx * f[0], sy: F.sy * f[1], sz: F.sz * f[2],
    data: new Int16Array(b.buffer, b.byteOffset, b.length / 2), ox: (f[0] - 1) / 2 * F.sx, oy: (f[1] - 1) / 2 * F.sy, oz: (f[2] - 1) / 2 * F.sz };
  Object.defineProperty(vol, '_ds', { value: ds, writable: true });
  return { vol, sites: m.sites };
}
function archCurve(vol, ctrl) { E.S.vol = vol; E.S.arch = { ctrl, s: null, ver: 0, z: null }; E.rebuildArch(); return E.S.arch.s; }
function siteDist(A, p) { // in-plane distance to the spline; flags sites beyond the arch ends
  let best = Infinity, bk = 0; for (let k = 0; k < A.n; k++) { const d = Math.hypot(p[0] - A.P[2 * k], p[1] - A.P[2 * k + 1]); if (d < best) { best = d; bk = k; } }
  return { d: best, atEnd: bk === 0 || bk === A.n - 1 };
}
const ids = IDS === 'all' ? fs.readdirSync(DIR).filter(f => /^[KMN]\d+\.json$/.test(f)).map(f => f.slice(0, -5)).sort() : IDS.split(',');
const rows = [];
for (const id of ids) {
  const { vol, sites } = loadCase(id); const t0 = Date.now();
  const sug = { upper: E.suggestArch(vol, { jaw: 'upper' }), lower: E.suggestArch(vol, { jaw: 'lower' }) };
  const ms = Date.now() - t0;
  const curves = { upper: sug.upper && archCurve(vol, sug.upper.ctrl), lower: sug.lower && archCurve(vol, sug.lower.ctrl) };
  for (const s of sites) {
    const jaw = s.region.startsWith('max') ? 'upper' : 'lower', p = [s.c[0], s.c[1]];
    const A = curves[jaw], r = A ? siteDist(A, p) : { d: null, atEnd: null };
    // ablation: slab placed at the annotated site's own height (as if the user scrolled exactly there)
    const o = E.suggestArch(vol, { z: s.c[2] }), ro = o ? siteDist(archCurve(vol, o.ctrl), p) : { d: null };
    const row = { id, vendor: { K: 'KaVo', M: 'Meyer', N: 'NewTom' }[id[0]], site: s.file, region: s.region, jaw,
      roiMm: s.size.map(x => +x.toFixed(1)), siteZ: +s.c[2].toFixed(1), occZ: sug[jaw] && +sug[jaw].occ.toFixed(1), slabZ: sug[jaw] && +sug[jaw].z.toFixed(1),
      distMm: r.d == null ? null : +r.d.toFixed(2), beyondEnd: r.atEnd, archLenMm: sug[jaw] && +sug[jaw].lengthMm.toFixed(0),
      distAtSiteHeightMm: ro.d == null ? null : +ro.d.toFixed(2), suggestMs: ms };
    rows.push(row); console.log(JSON.stringify(row));
  }
}
if (OUT) fs.writeFileSync(OUT, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const summ = (key, rs) => { const a = rs.map(r => r[key] == null ? Infinity : r[key]).sort((x, y) => x - y), n = a.length, q = p => a[Math.min(n - 1, Math.floor(p * n))];
  return `n=${n} median ${q(0.5).toFixed(2)} mm, p90 ${q(0.9).toFixed(2)}, max ${a[n - 1].toFixed(2)}, ≤3 mm ${(100 * a.filter(x => x <= 3).length / n).toFixed(1)}%, ≤6 mm ${(100 * a.filter(x => x <= 6).length / n).toFixed(1)}%`; };
console.log('\nAUTO (jaw level from occlusal plane):', summ('distMm', rows));
console.log('AT SITE HEIGHT (ablation):         ', summ('distAtSiteHeightMm', rows));
for (const g of ['max-ant', 'max-post', 'mand-ant', 'mand-post']) { const rs = rows.filter(r => r.region === g); if (rs.length) console.log(' ', g.padEnd(9), summ('distMm', rs)); }
