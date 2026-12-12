// Test the full surgical-guide builder (index.html's own code) on synthetic teeth with known geometry.
//   node tools/test-guide.mjs        → prints the checks and PASS / FAIL
// Teeth: open-bottomed cylinders (radius 3.8 mm, 8 mm tall, closed tops, like an intraoral scan) every 9 mm along a
// U-shaped arch, with one tooth missing where the implant goes. Checks: watertight / manifold / one piece, positive
// volume (outward normals), an open bore on the implant axis, solid sleeve support around it, the shell over the
// neighbouring teeth, and no guide vertex inside a tooth (the gap is respected).
import { loadEngine } from './app-engine.mjs';
const E = loadEngine(), S = E.S;

const R = 3.8, H = 8, base = 20, top = base + H, seg = 48;
S.vol = { ps: 0.25 };
S.arch.ctrl = [[30, 30], [40, 58], [60, 70], [80, 58], [90, 30]]; E.rebuildArch();
const A = S.arch.s, L = A.n * S.vol.ps;
// tooth centres every 9 mm along the arch; the 4th from the left end is missing
const centres = []; for (let s = 6, i = 0; s < L - 6; s += 9, i++) { const k = Math.round(s / S.vol.ps); if (i !== 3) centres.push([A.P[2 * k], A.P[2 * k + 1]]); else S.gapAt = [A.P[2 * k], A.P[2 * k + 1]]; }
const tris = [];
for (const [cx, cy] of centres) {
  const rim = j => [cx + R * Math.cos(2 * Math.PI * j / seg), cy + R * Math.sin(2 * Math.PI * j / seg)];
  for (let j = 0; j < seg; j++) { const a = rim(j), b = rim(j + 1);
    tris.push([a[0], a[1], base], [b[0], b[1], base], [b[0], b[1], top]); tris.push([a[0], a[1], base], [b[0], b[1], top], [a[0], a[1], top]); // side, normal out
    tris.push([cx, cy, top], [a[0], a[1], top], [b[0], b[1], top]); } // cap, normal up
}
S.scan = { P: new Float32Array(tris.flat()), aligned: true, ver: 1 }; S.jaw = 'lower';
const g = S.gapAt, head = [g[0], g[1], base - 1], apex = [g[0], g[1], base - 11];
S.implants = [{ head, apex }]; S.sleeve = { inner: 5, wall: 1, height: 5, offset: 9 };

const t0 = Date.now(), G = E.buildGuide({}), ms = Date.now() - t0, m = G.mesh, c = G.check;
const inside = p => { let n = 0; const y = p[1] + 1.3e-7, z = p[2] + 2.9e-7; // ray parity along +x
  for (let t = 0; t < m.idx.length; t += 3) { const P = k => [m.pos[m.idx[t + k] * 3], m.pos[m.idx[t + k] * 3 + 1], m.pos[m.idx[t + k] * 3 + 2]], a = P(0), b = P(1), d = P(2);
    const s1 = (b[1] - a[1]) * (z - a[2]) - (b[2] - a[2]) * (y - a[1]), s2 = (d[1] - b[1]) * (z - b[2]) - (d[2] - b[2]) * (y - b[1]), s3 = (a[1] - d[1]) * (z - d[2]) - (a[2] - d[2]) * (y - d[1]);
    if (!((s1 > 0 && s2 > 0 && s3 > 0) || (s1 < 0 && s2 < 0 && s3 < 0))) continue;
    const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (a[0] + (-ny * (y - a[1]) - nz * (z - a[2])) / nx > p[0]) n++; }
  return n % 2 === 1; };
const sleeveTop = head[2] + S.sleeve.offset, ro = S.sleeve.inner / 2 + S.sleeve.wall, zs = [sleeveTop - 1, sleeveTop - 2.5, sleeveTop - 4];
let worst = 0; // deepest guide vertex inside a tooth (mm)
for (let v = 0; v < m.pos.length; v += 3) { const p = [m.pos[v], m.pos[v + 1], m.pos[v + 2]];
  for (const [cx, cy] of centres) { const r = Math.hypot(p[0] - cx, p[1] - cy); if (r < R && p[2] < top && p[2] > base) worst = Math.max(worst, Math.min(R - r, top - p[2])); } }
const nb = centres.reduce((b, q) => Math.hypot(q[0] - g[0], q[1] - g[1]) < Math.hypot(b[0] - g[0], b[1] - g[1]) ? q : b);
const checks = [
  ['watertight, manifold, one piece', c.watertight && c.manifold && c.components === 1, JSON.stringify(c)],
  ['positive volume (normals point out)', c.volumeMm3 > 0, c.volumeMm3.toFixed(0) + ' mm³'],
  ['bore open on the implant axis', zs.every(z => !inside([g[0], g[1], z])), ''],
  ['bore open just inside the sleeve radius', zs.every(z => !inside([g[0] + ro - 0.3, g[1], z])), ''],
  ['sleeve support solid around the bore', zs.every(z => inside([g[0] + ro + 0.75, g[1], z]) && inside([g[0] - ro - 0.75, g[1], z])), ''],
  ['shell over the neighbouring tooth', inside([nb[0], nb[1], top + 0.1 + 1.25]), ''],
  ['no guide vertex inside a tooth (> half a grid cell)', worst <= G.res / 2, 'deepest ' + worst.toFixed(3) + ' mm'],
];
for (const [name, ok, info] of checks) console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  (' + info + ')' : ''));
console.log(`built in ${ms} ms, grid ${G.res} mm, ${c.triangles} triangles, ${G.dropped.pieces} loose bits removed`);
const pass = checks.every(x => x[1]); console.log(pass ? 'PASS' : 'FAIL'); process.exit(pass ? 0 : 1);
