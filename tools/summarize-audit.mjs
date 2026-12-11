// Summarize audit-dataset.mjs output (JSONL) into the numbers used in VALIDATION.md
import fs from 'node:fs';
const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l));
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const rng = a => a.length ? `${Math.min(...a)}–${Math.max(...a)}` : '—';
const out = {};
out.cases = rows.length;
out.errors = rows.filter(r => r.error).map(r => ({ id: r.id, error: r.error }));
const ok = rows.filter(r => r.loaded);
out.loaded = ok.length;
out.notLoaded = rows.filter(r => r.loaded === false).map(r => ({ id: r.id, problems: r.problems }));
const byV = {};
for (const r of ok) (byV[r.vendor] ??= []).push(r);
out.perVendor = Object.fromEntries(Object.entries(byV).map(([v, rs]) => [v, {
  cases: rs.length, makers: [...new Set(rs.map(r => r.maker))], ts: [...new Set(rs.map(r => r.ts))], bits: [...new Set(rs.map(r => r.bits))],
  dims: [...new Set(rs.map(r => r.dims.join('×')))], voxelMm: [...new Set(rs.map(r => r.spacing.join('/')))],
  fovMm: [...new Set(rs.map(r => r.extentMm.map(Math.round).join('×')))],
  framesReadAll: rs.every(r => r.framesRead === r.files), problemFiles: rs.reduce((a, r) => a + Object.values(r.problems).reduce((x, y) => x + y, 0), 0),
  loadS_median: med(rs.map(r => r.loadS)), loadS_range: rng(rs.map(r => r.loadS)), volumeMB_range: rng(rs.map(r => r.volumeMB)),
  downloadMB_median: med(rs.map(r => r.downloadMB)),
  spacingVsHeaderMaxAbs: Math.max(...rs.map(r => Math.abs(r.spacingVsHeader ?? 0))), isotropicAll: rs.every(r => r.isotropic),
  axialAll: rs.every(r => Math.abs(Math.abs(r.normal[2]) - 1) < 0.01), warnings: [...new Set(rs.flatMap(r => r.warnings))],
  greyLooksHU: rs.filter(r => r.looksHU).length, greyRange: rng(rs.flatMap(r => r.greyRange)),
}]));
const sites = ok.flatMap(r => r.sites.map(s => ({ ...s, vendor: r.vendor, id: r.id })));
const BONE = 0.2;
const frac = (a, f) => a.length ? +(a.filter(f).length / a.length * 100).toFixed(1) : NaN;
out.slicerAgreement = {
  sites: sites.length,
  maxRoundTripErrMm: Math.max(...sites.map(s => s.roundTripErrMm)),
  correct_insideVolumePct: frac(sites, s => s.inside >= 0.999),
  correct_onBonePct: frac(sites, s => s.boneFrac >= BONE),
  correct_onBone10Pct: frac(sites, s => s.boneFrac >= 0.1),
  paired_correctMoreBonePct: frac(sites, s => s.boneFrac > s.wrongBoneFrac),
  correct_boneFracMedian: med(sites.map(s => s.boneFrac)),
  wrongConvention_insideVolumePct: frac(sites, s => s.wrongInside >= 0.999),
  wrongConvention_onBonePct: frac(sites, s => s.wrongBoneFrac >= BONE),
  wrongConvention_boneFracMedian: med(sites.map(s => s.wrongBoneFrac)),
  perVendor: Object.fromEntries(Object.keys(byV).map(v => { const ss = sites.filter(s => s.vendor === v); return [v, { sites: ss.length, onBonePct: frac(ss, s => s.boneFrac >= BONE), wrongOnBonePct: frac(ss, s => s.wrongBoneFrac >= BONE) }]; })),
  perRegion: Object.fromEntries(['max-ant', 'mand-ant', 'max-post', 'mand-post'].map(g => { const ss = sites.filter(s => s.region === g); return [g, { sites: ss.length, onBonePct: frac(ss, s => s.boneFrac >= BONE) }]; })),
  offBone: sites.filter(s => s.boneFrac < BONE).map(s => ({ id: s.id, file: s.file, boneFrac: s.boneFrac, inside: s.inside })),
};
console.log(JSON.stringify(out, null, 1));
