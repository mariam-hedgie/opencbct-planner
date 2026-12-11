# Validation on real dental CBCT scans

**Date:** 2026-12-11 · **App version:** v1 (single-file `index.html`) · **Raw results:** [`validation/results.jsonl`](validation/results.jsonl), [`validation/summary.json`](validation/summary.json)

> Short version: **37 of 37 real CBCT scans** from **3 scanner brands** loaded with **0 errors**. That's 15,062 DICOM files and 6.7 GB.
> Experts marked 58 missing-tooth sites in 3D Slicer. Read through the app's coordinate handling, **100%** of those sites land inside the scan, and **every one** lands on more bone than under the classic wrong coordinate convention.
> The real data exposed **3 bugs**, all now fixed. **Not validated yet:** nerve-clearance accuracy on real anatomy, because this dataset has no nerve labels.

---

## 1. Dataset

Feng L., Li Z., Gu Q., Wang Y., Yu X. *Adults' dental cone beam computed tomography images dataset for detecting and classifying missing teeth.* **Scientific Data 13, 828 (2026).** Data: ScienceDB, [doi:10.57760/sciencedb.26465](https://doi.org/10.57760/sciencedb.26465), **CC BY 4.0**.

- 158 anonymized full-arch CBCT scans in DICOM, from three hospitals.
- 85 cases have 3D box annotations of missing-tooth sites, drawn in **3D Slicer** and reviewed by a five-dentist panel.
- **Why this dataset:** it's real clinical DICOM from three different scanners. Its annotations mark exactly where implants would go, and they come from independent, widely used software (3D Slicer) whose coordinate system we can check ours against.

**Sample used:** 37 annotated cases.

| Scanner | Cases |
|---|---|
| KaVo OP 3D Vision (Imaging Sciences 17-19) | all 14 |
| NewTom VGi | all 9 |
| Meyer SS-X9010DPro | 14 (every 4th case) |

**Privacy and storage:** cases were streamed straight out of the 22 GB archive with HTTP range requests and processed in memory. Only three cases were briefly written to disk for the visual check, and they were deleted afterwards. No scan data is kept in this repository, only the measurements.

---

## 2. What was measured, and why

All measurements use **the app's own code**: the same parser, volume builder and sampler the browser runs, loaded by [`tools/audit-dataset.mjs`](tools/audit-dataset.mjs).

| # | Measure | Definition | Why it matters |
|---|---|---|---|
| M1 | **Ingestion** | Every DICOM file parsed and every slice placed in the volume. Records transfer syntax, bit depth, image size and load time. | If it can't open real exports, nothing else matters. |
| M2 | **Geometry integrity** | Slice spacing computed from slice positions vs. the header's slice thickness. Isotropy, axial orientation, irregular-spacing warnings. | Every mm measurement (bone height, nerve distance) depends on correct spacing. |
| M3a | **Coordinate round-trip** | DICOM patient coordinates (LPS) → app volume coordinates → back to LPS, at every annotated site. | Exports (JSON, STL, CSV) are written in LPS, so the conversion must be exact. |
| M3b | **Agreement with 3D Slicer** | Each expert ROI (`*.mrk.json`, LPS) is mapped into the volume, and we measure the fraction of the box that is bone. Bone is defined by a two-level Otsu threshold (air / soft tissue / bone) computed per scan, so it adapts to each vendor's grey scale. | Independent check that what the app shows at a coordinate is what Slicer and the dentists meant at that coordinate. |
| M3c | **Negative control** | The same ROIs read with the classic bug: treating LPS as RAS, which flips x and y. | A good test has to be able to fail. If the wrong convention scored as well as the right one, M3b would prove nothing. |
| M4 | **Visual check** | One case per scanner loaded in the real app in a browser: annotated site turned into an implant, views inspected, arch drawn, panoramic and cross-section rendered. | Catches UI bugs that numbers miss. It found two. |
| M5 | **Performance** | Parse and volume-build time. Browser first-render time. Memory kept after loading. | Must run on Mom's laptop. |

---

## 3. Results

### M1 / M2: ingestion and geometry (37 / 37 loaded)

| Scanner | Cases | Matrix | Voxel (mm) | Field of view (mm) | Files read | Load time (median, range) | Volume in memory |
|---|---|---|---|---|---|---|---|
| KaVo | 14 | 640×640×400–448 | 0.25 iso | 160×160×100–112 | 100% | 0.5 s (0.4–0.8) | 328–367 MB |
| NewTom | 9 | 512×512×510 or 820×820×505 | 0.30 or 0.15 iso | 153³ or 123×123×76 | 100% | 1.1 s (0.5–1.4) | 267–679 MB |
| Meyer | 14 | 480×480×320 | 0.266 × 0.266 × 0.252 (anisotropic) | 127×127×80 | 100% | 0.3 s (0.2–0.3) | 147 MB |

- All 37 scans are *Explicit VR Little Endian*, 16-bit, axial.
- Computed slice spacing matched the header **exactly** in all 37 (max difference 0.000 mm). There were no irregular-spacing warnings.
- Meyer's non-cubic voxels (0.266 in-plane vs 0.252 between slices) were handled correctly. A viewer that assumes cubic voxels would be off by about 5% vertically on these scans.
- Grey values look Hounsfield-like (minimum ≈ −1000) on all vendors, but maximums range from 3,899 to 16,730. This confirms the app should keep calling them "grey values, not HU".

### M3: coordinate agreement with 3D Slicer (58 annotated sites)

| | **App's coordinate handling** | Wrong convention (negative control) |
|---|---|---|
| ROI inside the scan | **100%** | 32.8% |
| ROI on bone (≥ 20% of box is bone) | **86.2%** | 3.4% |
| ROI touching bone (≥ 10%) | **98.3%** | — |
| Median bone fraction | **0.37** | 0.00 |
| Site has more bone than the control | **58 / 58 (100%)** | — |
| LPS round-trip error | **≤ 4 × 10⁻¹⁵ mm** (floating-point limit) | — |

By region and scanner (sites "on bone", app's handling):

| Region | Sites | On bone |
|---|---|---|
| Upper front (max-ant) | 11 | 90.9% |
| Lower front (mand-ant) | 11 | 90.9% |
| **Upper back (max-post)** | 12 | **50.0%** |
| Lower back (mand-post) | 24 | 100% |

| Scanner | Sites | On bone | Control on bone |
|---|---|---|---|
| KaVo | 32 | 90.6% | 0% |
| NewTom | 11 | 81.8% | 18.2% |
| Meyer | 15 | 80.0% | 0% |

**Reading these numbers honestly**

- **The 8 sites under 20% bone are not coordinate errors.**
  - Every one is inside the scan and has more bone than the control.
  - 6 of the 8 are in the **upper back jaw**. Above the thin ridge there is the **maxillary sinus**, which is air, so an annotation box at a posterior-maxilla site is partly air. That is the anatomy, and it's why sinus lifts exist.
  - The other two are a narrow (3 mm wide) lower-front ridge and a 0.197 borderline case. I inspected one upper-back site and one lower-front site visually in the app, and both sit in a real toothless gap.
- **NewTom's control scores higher (18%)** because its large 153 mm field of view and centered patient mean a flipped point sometimes still lands on jaw. Even so, the app's handling found more bone at all 11 NewTom sites. On one site (N08) the margin was small: 0.446 vs 0.442.
- **The 20% cutoff is a judgment call**, so the threshold-free paired result (58/58) is the more reliable headline.

### M4: visual check in the real app

Annotated sites shown as implants:

| Case | Scanner | What the views showed |
|---|---|---|
| K01 | KaVo | Upper-back site: in maxillary bone below the sinus, in the gap behind the remaining teeth. Two adjacent upper-front sites: correctly flagged "CHECK" for being under 3 mm apart. Lower-front site: in a narrow incisor gap. |
| M01 | Meyer | Lower-back site: in a clear toothless gap between molars. |
| N01 | NewTom | Lower-back site: in a clear toothless gap between molars. |

The panoramic and cross-section views rendered correctly on the real KaVo scan: mandible, ramus, condyle, crowned teeth.

### M5: performance (browser and laptop-class Node)

| Case | Volume | Parse + build | First render (all views) |
|---|---|---|---|
| Meyer M01 | 480×480×320 | 0.25 s | 0.6 s |
| KaVo K01 | 640×640×448 | 0.56 s | 1.5 s |
| NewTom N01 | 820×820×505 (largest) | 1.1 s | 1.7 s |

---

## 4. Bugs found by real data, all fixed

1. **Crash when placing an implant before drawing an arch.** The tilt angles were blank and the number formatter threw an error. My synthetic tests always drew the arch first. *Fixed:* blank angles now show "—".
2. **Raw files kept in memory after loading,** which doubled memory use. *Measured on K01:* 736 MB kept before the fix, **369 MB** after (the volume only). This matters most for the 0.15 mm NewTom scans, where it saves about 680 MB.
3. **Implant numbering not reset when a new scan opens** (the first implant was labeled "I2"). *Fixed.*

There was also one earlier finding from the MRI exports on this computer: auto-selecting the series with the most files picked a 4D series. *Fixed* by ranking series by real volume size and adding a series picker.

---

## 5. What this does NOT show (limitations)

- **Nerve-clearance accuracy on real anatomy is not validated.** This dataset has no nerve-canal labels. The distance math is verified on a synthetic phantom with known geometry (expected 8.85 mm, measured 8.80 mm), but not against expert-traced canals. **Next step:** repeat with a dataset that has mandibular-canal labels. Two candidates:
  - the UNIMORE/ToothFairy IAN dataset (needs registration)
  - the DentVoxel 2026 dataset (38 structures including mandibular canals; distributed as NIfTI, so it needs a converter)
- **No comparison against DS Core or another cleared planner** on the same scan. Mom should measure a few bone heights in both.
- **Compressed DICOM wasn't exercised.** All 37 scans were uncompressed. JPEG/JPEG 2000 exports are still unsupported in v1.
- **Sample:** 37 of 158 cases, 3 scanner brands. Results may not extend to other scanners (Planmeca, Carestream, Sirona/Dentsply, Vatech).
- **The bone threshold is an automatic heuristic** (Otsu), not a clinical bone definition.
- **The arch curve is drawn by hand,** so panoramic and cross-section quality depend on the user.

---

## 6. Reproduce

```bash
node tools/audit-dataset.mjs results.jsonl K01,K02,N01,M01   # streams cases from ScienceDB, writes measurements only
node tools/summarize-audit.mjs results.jsonl                # tables above
```
The first run downloads the archive's ~6 MB index and caches it next to the results file. Delete it afterwards along with anything else you don't need.

## Automatic bone metrics on a real scan (2026-12-11)
Checked on public case M01 (the `#demo` sample plan, lower-left first molar site). The first version picked the opposing upper molar as the crest (closed-mouth scan), used a bone level too low for this scanner (soft tissue counted as bone), and stopped the height at fatty marrow. Fixed by: walking up from inside the jaw to find the crest, setting the bone level halfway between the soft-tissue mean and a two-class Otsu split of non-air voxels (404 on M01), averaging over ±0.5 mm, and ending the height only at air (≥1 mm) or 8 mm without bone. Result at the M01 site: crest 0.9 mm above the platform, 29.3 mm of bone to the lower border, ridge width 13.1 / 14.1 mm at 1 / 3 mm, walls 5.4 mm buccal / 4.8 mm lingual, consistent with the cross-section. This is one site; the bone values are guides to check on the image, not measurements to rely on.
