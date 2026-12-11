// Download ONE real, anonymized dental CBCT case (DICOM + 3D Slicer missing-tooth annotations)
// from the public dataset by Feng et al., Scientific Data 2026, doi:10.57760/sciencedb.26465 (CC BY 4.0).
// Only that case's files are fetched from the 22 GB archive (HTTP range requests).
//
//   node tools/fetch-sample-case.mjs            # default M01 (Meyer, ~80 MB)
//   node tools/fetch-sample-case.mjs K01 ./k01  # KaVo case (~180 MB)   ·  N01 = NewTom (~360 MB)
//
// Then open the folder with "Open folder…" in the app. Delete it when you're done.
import fs from 'node:fs'; import path from 'node:path';
import { listZip, fetchEntries } from './remote-zip.mjs';

const URL_ = 'https://download.scidb.cn/download?fileId=8e263f7b3391e011251970d5a86c8e2a&dataSetType=personal&fileName=Dataset_repaired.zip';
const SIZE = 23534221851;
const id = (process.argv[2] || 'M01').toUpperCase();
const out = process.argv[3] || `sample-cbct-${id}`;
const vendor = { K: 'Kavo', M: 'Meyer', N: 'Newtom' }[id[0]];
if (!vendor) { console.error('Case id must start with K (KaVo), M (Meyer) or N (NewTom), e.g. M01'); process.exit(1); }

console.log('Reading the archive index (~6 MB)…');
const index = await listZip(URL_, SIZE);
const pick = index.filter(e => !e.name.endsWith('/') && (e.name.startsWith(`Dataset/annotated/image/${vendor}/${id}/`) || e.name.startsWith(`Dataset/annotated/mask/${vendor}/${id}/`)));
if (!pick.length) { console.error(`Case ${id} not found among annotated cases.`); process.exit(1); }
const mb = pick.reduce((a, e) => a + e.csize, 0) / 1e6;
console.log(`Downloading ${id} (${vendor}): ${pick.length} files, ~${mb.toFixed(0)} MB…`);
const files = await fetchEntries(URL_, pick);
fs.mkdirSync(out, { recursive: true });
for (const f of files) fs.writeFileSync(path.join(out, path.basename(f.name)), f.data);
console.log(`Done → ${out}/  (open it with "Open folder…"; *.mrk.json files mark the missing-tooth sites)`);
console.log('Data: Feng et al., Scientific Data 2026, doi:10.57760/sciencedb.26465, CC BY 4.0.');
