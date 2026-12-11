// Runs the app's own parser + volume builder over a real export folder. Prints technical facts only (no patient info).
import fs from 'node:fs'; import path from 'node:path';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];
const a = js.indexOf("const $ = s =>"), b = js.indexOf('/* ---------------- State');
const c = js.indexOf('/* =====================================================================\n   DICOM PARSER'), d = js.indexOf('/* =====================================================================\n   LOADING');
const e = js.indexOf('let SERIES'), f = js.indexOf('function setVolume');
const code = js.slice(a, b) + js.slice(c, d) + js.slice(e, f) + `
let captured=null; function setVolume(v,w){ finishVolumeStats(v); captured={v,w}; }
return {parseDicom, extractFrames, buildVolume, get result(){return captured}};`;
const api = new Function('document', 'alert', code)({ querySelector: () => null }, m => console.log('ALERT', m));
const walk = p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap(n => walk(path.join(p, n))) : [p];
const files = walk(process.argv[2]);
const skip = n => /DICOMDIR$/i.test(n) || /\.(txt|xml|html?|exe|dll|ini|pdf|jpg|png|inf|zip)$/i.test(n) || /(^|\/)\./.test(n);
const frames = [], tsCount = {}, problems = {}; let notDicom = 0;
const t0 = Date.now();
for (const fp of files) {
  if (skip(fp)) continue;
  const x = fs.readFileSync(fp);
  try {
    const dd = await api.parseDicom(x.buffer.slice(x.byteOffset, x.byteOffset + x.length));
    if (!dd) { notDicom++; continue; }
    const fr = api.extractFrames(dd, fp);
    if (fr.length) tsCount[fr[0].ts] = (tsCount[fr[0].ts] || 0) + 1;
    frames.push(...fr);
  } catch (err) { const k = err.message === 'compressed' ? 'compressed: ' + err.ts : err.message; problems[k] = (problems[k] || 0) + 1; }
}
const series = {};
for (const fr of frames) { const k = fr.series; series[k] ??= { n: 0, size: fr.cols + 'x' + fr.rows, modality: fr.modality, maker: fr.maker.split(' ')[0], bits: fr.bits }; series[k].n++; }
console.log('files:', files.length, '| frames read:', frames.length, '| non-DICOM skipped:', notDicom, '| parse ms:', Date.now() - t0);
console.log('transfer syntaxes:', tsCount, '| problems:', problems);
console.log('series:', Object.values(series).sort((p, q) => q.n - p.n));
if (frames.length) {
  api.buildVolume(frames, []);
  const { v, w } = api.result;
  console.log('volume:', { dims: [v.nx, v.ny, v.nz], spacing: [v.sx, v.sy, v.sz].map(s => +s.toFixed(3)), extentMm: [v.X, v.Y, v.Z].map(s => +s.toFixed(1)), min: v.min, max: v.max, p01: v.p01, p995: v.p995, sliceNormal: v.normal.map(s => +s.toFixed(2)), mb: +(v.data.byteLength / 1e6).toFixed(0) });
  console.log('warnings:', w);
}
