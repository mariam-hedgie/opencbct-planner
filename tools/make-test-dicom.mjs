// Generates a synthetic CBCT-like DICOM series (no patient data) to test the parser.
// Usage: node tools/make-test-dicom.mjs <outdir> [implicit]
// Known geometry: bone block 20 mm tall (z 10..30 mm), nerve canal centred at z=16 mm, x=30 mm.
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] || 'test-dicom';
const implicit = process.argv[3] === 'implicit';
fs.mkdirSync(out, { recursive: true });
const nx = 128, ny = 112, nz = 90, sxy = 0.5, sz = 0.5;
const studyUID = '1.2.826.0.1.3680043.9.7777.1', seriesUID = studyUID + (process.env.SERIES || '.1');

function el(g, e, vr, val) {
  let data;
  if (typeof val === 'string') { let s = val; if (s.length % 2) s += (vr === 'UI' ? '\0' : ' '); data = Buffer.from(s, 'latin1'); }
  else if (vr === 'US') { data = Buffer.alloc(2); data.writeUInt16LE(val); }
  else data = val;
  const long = ['OB', 'OW', 'SQ', 'UN', 'UT'].includes(vr);
  let h;
  if (implicit && g !== 2) { h = Buffer.alloc(8); h.writeUInt16LE(g, 0); h.writeUInt16LE(e, 2); h.writeUInt32LE(data.length, 4); }
  else if (long) { h = Buffer.alloc(12); h.writeUInt16LE(g, 0); h.writeUInt16LE(e, 2); h.write(vr, 4, 'latin1'); h.writeUInt32LE(data.length, 8); }
  else { h = Buffer.alloc(8); h.writeUInt16LE(g, 0); h.writeUInt16LE(e, 2); h.write(vr, 4, 'latin1'); h.writeUInt16LE(data.length, 6); }
  return Buffer.concat([h, data]);
}

const order = [...Array(nz).keys()].sort(() => Math.random() - 0.5); // files written in random order
for (const k of order) {
  const z = k * sz;
  const px = Buffer.alloc(nx * ny * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * sxy, y = j * sxy;
    let v = -1000;
    // straight "jaw" bar running along y, centred x=30mm, 12 mm wide, bone z 10..30
    if (Math.abs(x - 30) < 6 && z > 10 && z < 30) v = (Math.abs(x - 30) > 4.8 || z < 11.2 || z > 28.8) ? 1600 : 650;
    if (Math.abs(x - 30) < 6 && z > 10 && z < 30 && (x - 30) ** 2 + (z - 16) ** 2 < 1.5 ** 2) v = 120; // nerve canal r=1.5
    px.writeInt16LE(v + 1024, (j * nx + i) * 2); // stored with intercept -1024
  }
  const tsUID = implicit ? '1.2.840.10008.1.2' : '1.2.840.10008.1.2.1';
  const metaBody = Buffer.concat([
    el(2, 1, 'OB', Buffer.from([0, 1])),
    el(2, 2, 'UI', '1.2.840.10008.5.1.4.1.1.2'),
    el(2, 3, 'UI', seriesUID + '.' + (k + 1)),
    el(2, 0x10, 'UI', tsUID),
  ]);
  const meta = Buffer.concat([el(2, 0, 'UL', (() => { const b = Buffer.alloc(4); b.writeUInt32LE(metaBody.length); return b; })()), metaBody]);
  const body = Buffer.concat([
    el(8, 0x20, 'DA', '20261201'),
    el(8, 0x60, 'CS', 'CT'),
    el(8, 0x70, 'LO', 'TestScanner'),
    el(0x10, 0x10, 'PN', 'TEST^PHANTOM'),
    el(0x18, 0x50, 'DS', String(sz)),
    el(0x20, 0x0D, 'UI', studyUID),
    el(0x20, 0x0E, 'UI', seriesUID),
    el(0x20, 0x13, 'IS', String(k + 1)),
    el(0x20, 0x32, 'DS', `-30\\-25\\${(-40 + z).toFixed(2)}`),
    el(0x20, 0x37, 'DS', '1\\0\\0\\0\\1\\0'),
    el(0x28, 0x02, 'US', 1),
    el(0x28, 0x04, 'CS', 'MONOCHROME2'),
    el(0x28, 0x10, 'US', ny),
    el(0x28, 0x11, 'US', nx),
    el(0x28, 0x30, 'DS', `${sxy}\\${sxy}`),
    el(0x28, 0x100, 'US', 16),
    el(0x28, 0x101, 'US', 16),
    el(0x28, 0x102, 'US', 15),
    el(0x28, 0x103, 'US', 0),
    el(0x28, 0x1052, 'DS', '-1024'),
    el(0x28, 0x1053, 'DS', '1'),
    el(0x7FE0, 0x10, 'OW', px),
  ]);
  fs.writeFileSync(path.join(out, `IM${String(order.indexOf(k)).padStart(4, '0')}.dcm`), Buffer.concat([Buffer.alloc(128), Buffer.from('DICM'), meta, body]));
}
console.log(`wrote ${nz} slices to ${out} (${implicit ? 'implicit' : 'explicit'} VR)`);
