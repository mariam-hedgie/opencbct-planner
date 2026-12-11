// Builds demo/sample-scan-M01.js, the real scan behind the sample plan (index.html#demo).
// Source: case M01 of Feng et al., Science Data Bank 2026, doi:10.57760/sciencedb.26465 (CC BY 4.0).
//
//   node tools/fetch-sample-case.mjs M01          # downloads sample-cbct-M01/ (~80 MB, not committed)
//   node tools/make-demo-scan.mjs sample-cbct-M01 demo/sample-scan-M01.js
//
// Processing: read with the app's own DICOM parser; keep only geometry (no header data);
// crop to x 16..464, y 16..400 of 480×480; average 2×2×2 blocks (0.27 → 0.53 mm voxels);
// clip to −1000..3000 and round to 8-unit steps; store per-row deltas as low bytes then high bytes,
// gzip, base64 into a JS file. index.html decodes it with the browser's DecompressionStream.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const [dir, out = 'demo/sample-scan-M01.js'] = process.argv.slice(2);
if (!dir) { console.error('usage: node tools/make-demo-scan.mjs <M01 DICOM folder> [out.js]'); process.exit(1); }

// load with the app's parser (same approach as tools/inspect-scan.mjs)
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];
const a = js.indexOf("const $ = s =>"), b = js.indexOf('/* ---------------- State');
const c = js.indexOf('/* =====================================================================\n   DICOM PARSER'), d = js.indexOf('/* =====================================================================\n   LOADING');
const e = js.indexOf('let SERIES'), f = js.indexOf('function setVolume');
const api = new Function('document', 'alert', js.slice(a, b) + js.slice(c, d) + js.slice(e, f) + `
let captured=null; function setVolume(v,w){ finishVolumeStats(v); captured=v; }
return {parseDicom, extractFrames, buildVolume, get vol(){return captured}};`)({ querySelector: () => null }, m => console.log('ALERT', m));
const frames = [];
for (const n of fs.readdirSync(dir).sort()) {
  if (!n.endsWith('.dcm')) continue; const x = fs.readFileSync(path.join(dir, n));
  const dd = await api.parseDicom(x.buffer.slice(x.byteOffset, x.byteOffset + x.length)); if (dd) frames.push(...api.extractFrames(dd, n));
}
api.buildVolume(frames, []); const v = api.vol;
if (!v || v.nx !== 480 || v.ny !== 480) { console.error('Expected the 480×480 Meyer case M01'); process.exit(1); }

const F = 2, Q = 8, cr = { x0: 16, x1: 464, y0: 16, y1: 400, z0: 0, z1: v.nz };
const nx = (cr.x1 - cr.x0) / F, ny = (cr.y1 - cr.y0) / F, nz = Math.floor((cr.z1 - cr.z0) / F), n = nx * ny * nz;
const q = new Int16Array(n);
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  let s = 0;
  for (let kk = 0; kk < F; kk++) for (let jj = 0; jj < F; jj++) for (let ii = 0; ii < F; ii++)
    s += v.data[(cr.z0 + k * F + kk) * v.nx * v.ny + (cr.y0 + j * F + jj) * v.nx + cr.x0 + i * F + ii];
  q[k * nx * ny + j * nx + i] = Math.round((Math.max(-1000, Math.min(3000, s / (F * F * F))) + 1000) / Q);
}
const lo = new Uint8Array(n), hi = new Uint8Array(n);
for (let i = 0; i < n; i++) { const dlt = q[i] - (i % nx ? q[i - 1] : 0); lo[i] = dlt & 255; hi[i] = (dlt >> 8) & 255; }
const gz = zlib.gzipSync(Buffer.concat([lo, hi]), { level: 9 });
const r = x => +x.toFixed(5);
const hdr = {
  nx, ny, nz, sx: r(v.sx * F), sy: r(v.sy * F), sz: r(v.sz * F),
  origin: [v.origin[0] + (cr.x0 + (F - 1) / 2) * v.sx, v.origin[1] + (cr.y0 + (F - 1) / 2) * v.sy, v.origin[2] + (cr.z0 + (F - 1) / 2) * v.sz].map(r),
  rowDir: v.rowDir, colDir: v.colDir, normal: v.normal, encoding: 'q8-rowdelta-bytesplit-gzip', step: Q, offset: -1000,
  source: { id: 'M01', vendor: 'Meyer SS-X9010DPro-3DE', original: `${v.nx}x${v.ny}x${v.nz} @ ${r(v.sx)}x${r(v.sy)}x${r(v.sz)} mm` },
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `/* Sample CBCT for the OpenCBCT Planner demo (index.html#demo).
   Source: case M01 of Feng L., Li Z., Gu Q., Wang Y., Yu X. "Adults' dental cone beam computed tomography images
   dataset for detecting and classifying missing teeth". Science Data Bank, 2026. doi:10.57760/sciencedb.26465.
   Licence: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
   Changes made: all DICOM header data removed (only geometry kept); cropped to ${cr.x1 - cr.x0}x${cr.y1 - cr.y0} of ${v.nx}x${v.ny} pixels;
   downsampled 2x in every direction by averaging (0.27 mm -> 0.53 mm voxels); values clipped to -1000..3000 and rounded to ${Q} HU steps.
   Built by tools/make-demo-scan.mjs. */
window.OCP_SAMPLE_SCAN = ${JSON.stringify(hdr)};
window.OCP_SAMPLE_SCAN.data = "${gz.toString('base64')}";
`);
console.log(`${out}: ${nx}×${ny}×${nz} voxels, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
