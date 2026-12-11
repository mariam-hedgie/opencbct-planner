// Node test: runs the app's DICOM parser + volume builder on a folder or zip.
import fs from 'node:fs'; import path from 'node:path';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];
const a = js.indexOf("const $ = s =>"), b = js.indexOf('/* ---------------- State');
const c = js.indexOf('/* =====================================================================\n   DICOM PARSER'), d = js.indexOf('/* =====================================================================\n   LOADING');
const e = js.indexOf('let SERIES'), f = js.indexOf('function setVolume');
const code = js.slice(a, b) + js.slice(c, d) + js.slice(e, f) + `
let captured=null; function setVolume(v,w){ finishVolumeStats(v); captured={v,w}; }
return {parseDicom, extractFrames, buildVolume, unzipEntries, get result(){return captured}};`;
const api = new Function('document', 'alert', code)({ querySelector: () => null }, m => console.log('ALERT', m));
const target = process.argv[2];
let files = [];
if (target.endsWith('.zip')) { const ab = fs.readFileSync(target); files = await api.unzipEntries(ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.length)); }
else files = fs.readdirSync(target).map(n => ({ name: n, arrayBuffer: async () => { const x = fs.readFileSync(path.join(target, n)); return x.buffer.slice(x.byteOffset, x.byteOffset + x.length); } }));
const frames = [];
for (const fl of files) { const dd = await api.parseDicom(await fl.arrayBuffer()); if (dd) frames.push(...api.extractFrames(dd, fl.name)); }
api.buildVolume(frames, []);
const { v, w } = api.result;
const at = (x, y, z) => v.data[Math.round(z / v.sz) * v.nx * v.ny + Math.round(y / v.sy) * v.nx + Math.round(x / v.sx)];
console.log(JSON.stringify({ files: files.length, dims: [v.nx, v.ny, v.nz], spacing: [v.sx, v.sy, v.sz], origin: v.origin, min: v.min, max: v.max, patient: v.meta.patient, warns: w }));
// Known phantom: cortex at (30+5.5, y, 20)=1600, cancellous (30,y,25)=650, nerve centre (30,y,16)=120, air (5,5,5)=-1000
// z in volume mm: slice positions start at -40 → bone z(10..30 phantom) = same in volume mm since sorted ascending from first slice
const checks = { air: at(5, 5, 5), cancellous: at(30, 20, 25), cortex: at(35.5, 20, 20), nerve: at(30, 20, 16) };
console.log(checks);
const ok = checks.air === -1000 && checks.cancellous === 650 && checks.cortex === 1600 && checks.nerve === 120 && v.nz === 90 && Math.abs(v.sz - 0.5) < 1e-6;
console.log(ok ? 'PASS' : 'FAIL'); if (!ok) process.exit(1);
