// Node test: decode compressed DICOM with the app's own code + bundled codecs and compare
// pixel-for-pixel with an uncompressed reference of the same image.
//   node tools/test-compressed.mjs compressed.dcm reference.dcm [more pairs…]
//   node tools/test-compressed.mjs --dir compressedFolder referenceFolder   (pairs files by name)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
globalThis.require = createRequire(import.meta.url); globalThis.__dirname = path.dirname(new URL(import.meta.url).pathname); globalThis.__filename = new URL(import.meta.url).pathname;
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const m of html.matchAll(/<script id="codec-[^"]*">([\s\S]*?)<\/script>/g)) (0, eval)(m[1]);
const js = html.split('<script>')[1].split('</script>')[0];
const c = js.indexOf('/* =====================================================================\n   DICOM PARSER'), d = js.indexOf('/* =====================================================================\n   LOADING');
const api = new Function('document', js.slice(js.indexOf('const T = {'), js.indexOf('/* ---------------- State')) + js.slice(c, d) +
  '\nreturn {parseDicom, extractFrames, decodeFrames, readFramePixels};')({ createElement: () => null });
// tolerate files where T is defined inside the PARSER section
const load = async f => { const x = fs.readFileSync(f); const dd = await api.parseDicom(x.buffer.slice(x.byteOffset, x.byteOffset + x.length)); const fr = api.extractFrames(dd, f); await api.decodeFrames(fr); return fr; };
const pix = fr => { const o = new Int16Array(fr.rows * fr.cols); api.readFramePixels(fr, o, 0); return o; };
let pairs = [];
const a = process.argv.slice(2);
if (a[0] === '--dir') pairs = fs.readdirSync(a[1]).sort().map(n => [path.join(a[1], n), path.join(a[2], n)]);
else for (let i = 0; i < a.length; i += 2) pairs.push([a[i], a[i + 1]]);
let fail = 0, frames = 0, maxErr = 0, ts = '';
const t0 = Date.now();
for (const [cf, rf] of pairs) {
  try {
    const A = await load(cf), B = await load(rf);
    if (A.length !== B.length) throw new Error(`frames ${A.length} vs ${B.length}`);
    for (let k = 0; k < A.length; k++) {
      const pa = pix(A[k]), pb = pix(B[k]); let e = 0;
      for (let i = 0; i < pa.length; i++) e = Math.max(e, Math.abs(pa[i] - pb[i]));
      maxErr = Math.max(maxErr, e); frames++;
    }
    ts = A[0].ts;
  } catch (err) { fail++; console.log('FAIL', path.basename(cf), err.message); }
}
console.log(JSON.stringify({ files: pairs.length, frames, failures: fail, maxAbsDiff: maxErr, ts, ms: Date.now() - t0 }));
