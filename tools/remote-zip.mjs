// Read selected folders out of a huge remote ZIP (ZIP64) using HTTP range requests.
import zlib from 'node:zlib';
export async function range(url, a, b) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers: { Range: `bytes=${a}-${b}` } });
      if (r.status !== 206) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { if (attempt === 3) throw e; await new Promise(r => setTimeout(r, 2000 * (attempt + 1))); }
  }
}
export async function listZip(url, size) {
  const tail = await range(url, size - 65557, size - 1);
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let cdOff = tail.readUInt32LE(eocd + 16), cdSize = tail.readUInt32LE(eocd + 12), n = tail.readUInt16LE(eocd + 10);
  const loc = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x07]));
  if (loc >= 0) {
    const e64off = Number(tail.readBigUInt64LE(loc + 8));
    const e64 = await range(url, e64off, e64off + 55);
    n = Number(e64.readBigUInt64LE(32)); cdSize = Number(e64.readBigUInt64LE(40)); cdOff = Number(e64.readBigUInt64LE(48));
  }
  const cd = await range(url, cdOff, cdOff + cdSize - 1);
  const ents = []; let p = 0;
  for (let i = 0; i < n && p < cd.length; i++) {
    const method = cd.readUInt16LE(p + 10); let csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24);
    const nl = cd.readUInt16LE(p + 28), el = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32); let lho = cd.readUInt32LE(p + 42);
    const name = cd.toString('utf8', p + 46, p + 46 + nl);
    let x = p + 46 + nl; const xe = x + el;
    while (x < xe) { const id = cd.readUInt16LE(x), sz = cd.readUInt16LE(x + 2); if (id === 1) { let q = x + 4;
      if (usize === 0xFFFFFFFF) { usize = Number(cd.readBigUInt64LE(q)); q += 8; }
      if (csize === 0xFFFFFFFF) { csize = Number(cd.readBigUInt64LE(q)); q += 8; }
      if (lho === 0xFFFFFFFF) { lho = Number(cd.readBigUInt64LE(q)); q += 8; } } x += 4 + sz; }
    ents.push({ name, method, csize, usize, lho });
    p = xe + cl;
  }
  return ents;
}
// download entries, one ranged request per contiguous run (entries far apart in the archive are fetched separately)
export async function fetchEntries(url, ents) {
  ents = [...ents].sort((a, b) => a.lho - b.lho);
  const groups = []; let g = [];
  for (const e of ents) { const prev = g[g.length - 1]; if (prev && e.lho - (prev.lho + prev.csize) > 4e6) { groups.push(g); g = []; } g.push(e); }
  if (g.length) groups.push(g);
  const out = []; for (const grp of groups) out.push(...await fetchRun(url, grp)); return out;
}
async function fetchRun(url, ents) {
  const a = ents[0].lho, last = ents[ents.length - 1], b = last.lho + 30 + 1024 + last.csize;
  const buf = await range(url, a, b);
  return ents.map(e => {
    const o = e.lho - a, nl = buf.readUInt16LE(o + 26), xl = buf.readUInt16LE(o + 28), s = o + 30 + nl + xl;
    const raw = buf.subarray(s, s + e.csize);
    return { name: e.name, data: e.method === 0 ? raw : zlib.inflateRawSync(raw) };
  });
}
