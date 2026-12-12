// Load OpenCBCT Planner's own code from index.html (the same code the browser runs) for Node-based tests.
import fs from 'node:fs';
export function loadEngine() {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const i0 = html.indexOf('\n<script>\n') + 10, js = html.slice(i0, html.indexOf('\n</script>', i0)); // the main app script
  const cut = (a, b) => { const i = js.indexOf(a), j = js.indexOf(b, i); if (i < 0 || j < 0) throw new Error('marker not found: ' + a.slice(0, 40)); return js.slice(i, j); };
  const code = cut("const $ = s =>", '/* ---------------- State') +
    'const S = { vol: null, arch: { ctrl: [], s: null, ver: 0, z: null }, csS: 0 };\n' +
    cut('/* =====================================================================\n   DICOM PARSER', '/* =====================================================================\n   LOADING') +
    cut('let SERIES', 'function setVolume') +
    cut('function makeDemo', '/* =====================================================================\n   SAMPLING') +
    cut('function makeSampler', '/* =====================================================================\n   VIEWS') +
    cut('// 3D distance transform with nearest-site index', '\n\nconst G3 = {') + `
function implDir(im) { return unit(sub(im.apex, im.head)); }
function scanWorldMesh() { const P = S.scan.P; return { pos: P }; } // tests pass the scan already in volume coordinates
let captured=null; function setVolume(v,w){ finishVolumeStats(v); captured={v,w}; }
return {S, makeDemo, sugCanalBox, sugCanalFeatures, sugCanalProb, SUG_NF, parseDicom, extractFrames, buildVolume, finishVolumeStats, makeSampler, rebuildArch, archFrameAt, dsVolume, suggestArch,
  suggestNerve: typeof suggestNerve === 'function' ? suggestNerve : null, buildGuide, guideCheck, gdPolygonize, get result(){return captured}};`;
  return new Function('document', 'alert', code)({ querySelector: () => null }, () => { });
}
