# Validation on real dental CBCT scans

**Date:** 2026-12-11 · **App version:** v1 (single-file `index.html`) · **Raw results:** [`validation/results.jsonl`](validation/results.jsonl), [`validation/summary.json`](validation/summary.json)

> Short version: **37 of 37 real CBCT scans** from **3 scanner brands** loaded with **0 errors**. That's 15,062 DICOM files and 6.7 GB.
> Experts marked 58 missing-tooth sites in 3D Slicer. Read through the app's coordinate handling, **100%** of those sites land inside the scan, and **every one** lands on more bone than under the classic wrong coordinate convention.
> The real data exposed **3 bugs**, all now fixed. Nerve-clearance distances on real anatomy are still not validated, because this dataset has no nerve labels.
> **Added in §7:** the arch and nerve-path suggestions, tested on held-out public scans. The suggested arch passes a median 1.69 mm from 44 expert-marked implant sites in 31 scans. The suggested nerve path lies a mean 1.56 mm from 62 expert-segmented canals in 31 other scans (1.34 mm with one extra click).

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

- **Nerve-clearance accuracy on real anatomy is not validated.** This dataset has no nerve-canal labels. The distance math is verified on a synthetic phantom with known geometry (expected 8.85 mm, measured 8.80 mm), but not against expert-traced canals. §7 now measures how close a *suggested* canal path comes to expert canal masks (PMCanalSeg). The implant-to-canal clearance number itself has still not been compared with expert canals; that is the next step, using the same data.
- **No comparison against DS Core or another cleared planner** on the same scan. Mom should measure a few bone heights in both.
- **Compressed DICOM wasn't exercised.** All 37 scans were uncompressed. JPEG/JPEG 2000 exports are still unsupported in v1.
- **Sample:** 37 of 158 cases, 3 scanner brands. Results may not extend to other scanners (Planmeca, Carestream, Sirona/Dentsply, Vatech).
- **The bone threshold is an automatic heuristic** (Otsu), not a clinical bone definition.
- **The arch curve is drawn by hand or suggested and then checked by the user** (§7), so panoramic and cross-section quality depend on the user.

---

## 6. Reproduce

```bash
node tools/audit-dataset.mjs results.jsonl K01,K02,N01,M01   # streams cases from ScienceDB, writes measurements only
node tools/summarize-audit.mjs results.jsonl                # tables above
```
The first run downloads the archive's ~6 MB index and caches it next to the results file. Delete it afterwards along with anything else you don't need.

## Automatic bone metrics on a real scan (2026-12-11)
Checked on public case M01 (the `#demo` sample plan, lower-left first molar site). The first version picked the opposing upper molar as the crest (closed-mouth scan), used a bone level too low for this scanner (soft tissue counted as bone), and stopped the height at fatty marrow. Fixed by: walking up from inside the jaw to find the crest, setting the bone level halfway between the soft-tissue mean and a two-class Otsu split of non-air voxels (404 on M01), averaging over ±0.5 mm, and ending the height only at air (≥1 mm) or 8 mm without bone. Result at the M01 site: crest 0.9 mm above the platform, 29.3 mm of bone to the lower border, ridge width 13.1 / 14.1 mm at 1 / 3 mm, walls 5.4 mm buccal / 4.8 mm lingual, consistent with the cross-section. This is one site; the bone values are guides to check on the image, not measurements to rely on.

---

## 7. Arch and nerve-canal suggestions (technical report, 2026-12-11)

**Summary.** Two assistants each propose a plan element as a preview. The user must **Accept** it (and can then edit it) or **Discard** it; nothing is applied silently. Both run offline inside `index.html`.

- **Suggest arch** uses classical image analysis. No learned model is involved.
- **Suggest nerve path** uses a small learned model plus a minimal-path search between the user's clicks. The model is a multilayer perceptron (14 features → 12 hidden units → 1 output); its 193 weights are embedded in the page.

Both were tuned on development cases only, then run **once** on held-out test cases.

| | Held-out test data | Main result |
|---|---|---|
| Arch | 31 Feng et al. scans (3 scanner brands), 44 expert-annotated missing-tooth sites | median distance from a site to the suggested arch **1.69 mm**; **79.5%** of sites within 3 mm, **95.5%** within 6 mm |
| Nerve | 31 PMCanalSeg scans, 62 expert-segmented mandibular canals | from two clicks at the canal ends, mean distance from the path to the expert centreline is **1.56 mm** (median 1.38), with **74%** of path points within 2 mm; with a third click in the middle, **1.34 mm** and **80%**. A straight line scores 7.66 mm |

### 7.1 Methods

**Arch (classical).**
1. The volume is block-averaged to about 0.5 mm voxels.
2. The occlusal plane is the axial level with the most voxels above the scan's 99.9th grey-value percentile (enamel and restorations).
3. A 5 mm axial slab is taken 12 mm below that level for the lower jaw, or 12 mm above it for the upper jaw. It is:
   - normalised between the scan's own bone and dense-bone Otsu levels
   - thresholded at 0.2 and closed by 2 mm
   - turned into a distance-to-edge "ridge" image, capped at 6 mm.
4. Dynamic programming in polar coordinates around an estimated arch centre (±115°, 2° steps, with a smoothness penalty) traces the ridge. It runs twice, re-centring between runs, and unsupported ends are trimmed.
5. The trace is resampled to 9 control points of the app's own arch spline.

The whole step takes about 0.4–0.7 s per scan.

**Nerve (learned cost + minimal path).** The user first clicks at least two points on the canal, typically near the mental foramen and near the mandibular foramen.
1. In a box around the clicks (15 mm margin, ~0.5 mm voxels), 14 features are computed per voxel, each normalised by the box's own median and 5–95% spread:
   - the Gaussian-smoothed grey value at 0.75, 1.5 and 3 mm
   - two contrast terms (3 mm − 0.75 mm and 6 mm − 3 mm)
   - the three Hessian eigenvalues at each of 0.75, 1.5 and 3 mm, scale-normalised (a canal is a dark tube in bright bone).
2. The MLP (tanh hidden layer, sigmoid output) turns these into a canal probability *p*.
3. Dijkstra's algorithm on the 26-neighbour grid finds the cheapest path through the clicks in order, with step cost 0.05 + (1 − *p*)².
4. The path is smoothed and resampled every 2 mm.

On the demo scan in the browser this takes 1–2 s.

**Training.** `tools/train-canal.mjs` trains the model:
- Data: 13 PMCanalSeg scans (Patient_009, 015, …, 081: every 6th scan).
- Samples per canal: up to 2,500 voxels inside the canal mask, up to 2,500 "near-miss" voxels 1–6 mm from it, and 2,500 random voxels from the box (174,573 samples in all).
- Fitting: class-balanced cross-entropy, Adam, 25 epochs, fixed seed.
- Model selection used the 5 development scans only, covering the feature set, hidden size and cost shape. Two later models trained on 20 scans (12 and 24 hidden units) were also compared on the development scans. They were no better: their mean distance was 2.20 and 1.98 mm versus 1.58 mm, mostly because of one development scan with an unusual grey scale. The 13-scan model was kept.

### 7.2 Data and splits (fixed before testing)

**Arch.** Data: Feng et al. 2026 (§1; ScienceDB doi:10.57760/sciencedb.26465, CC BY 4.0), the same 37 audited scans as §3.
- Development: 6 scans (K01, K11, N03, N09, M01, M45).
- Test: the other 31 (K02–K14 without K11; N01–N08 without N03; M05, M09, …, M53).
- Reference: the centre of each expert-annotated missing-tooth region, drawn in 3D Slicer and reviewed by five dentists. An implant goes at these sites, so the arch has to pass through them.

**Nerve.** Data: PMCanalSeg, Li et al. 2026 (Harvard Dataverse doi:10.7910/DVN/RTIGTP, CC0 1.0). It has 191 full-skull CBCT scans (0.25 × 0.25 × 0.31 mm voxels) with voxel masks of both mandibular canals.
- Development: Patient_001–005.
- Training: listed above.
- Test: 31 scans (Patient_006, 012, …, 186). The three sets do not overlap.
- Reference centreline for each canal: the geodesic centreline of its mask in 1 mm bins, from one end to the other.

### 7.3 Metrics

**Arch.**
- Measure: the in-plane distance from each annotated site centre to the suggested arch curve of that site's jaw. Reported as median, 90th percentile and maximum.
- Success rates: the share of sites within 3 mm (well inside a molar's width of the jaw midline, so the panoramic and cross-sections stay usable) and within 6 mm.
- Ablation: the same measurement with the slab placed at each site's own height ("oracle height").

**Nerve.** For each canal, the suggested path is compared with the reference centreline:
- mean distance (path → reference) and symmetric mean distance
- 95th-percentile Hausdorff distance (HD95) and maximum Hausdorff distance
- % of path points within 1 mm and within 2 mm of the reference
- % of path points inside the expert canal mask.

The clicks are simulated users:
- *exact ends*: clicks at the reference endpoints
- *1 mm click error*: both clicks moved randomly, about 1 mm RMS, seeded
- *3 clicks*: exact ends plus the reference midpoint.

Baseline: a straight line between the clicks.

### 7.4 Results

**Arch: held-out, 31 scans, 44 sites.**

| | Sites | Median | p90 | Max | ≤ 3 mm | ≤ 6 mm |
|---|---|---|---|---|---|---|
| **All** | 44 | **1.69 mm** | 5.16 | 8.68 | **79.5%** | **95.5%** |
| Lower jaw | 30 | 1.09 | | | 90% | |
| Upper jaw | 14 | 2.86 | | | 57% | |
| Lower front | 9 | 0.75 | | 1.31 | 100% | 100% |
| Lower back | 21 | 1.86 | | 6.00 | 86% | 100% |
| Upper front | 9 | 2.50 | | 8.68 | 67% | 78% |
| Upper back | 5 | 3.63 | | 5.23 | 40% | 100% |
| KaVo | 24 | 1.16 | | | 88% | 96% |
| NewTom | 8 | 3.79 | | | 38% | 100% |
| Meyer | 12 | 1.60 | | | 92% | 92% |
| *Ablation: slab at site height* | 44 | 2.55 | 5.39 | 8.42 | 63.6% | 90.9% |

- In 22 of 31 scans every site was within 3 mm, and in 29 of 31 within 6 mm. Both failures beyond 6 mm were in the upper front region: K12 at 6.58 mm and M41 at 8.68 mm.
- Development cases, for comparison: median 1.22 mm, 92.9% within 3 mm. The drop on the test set shows how far the development cases flattered the method.
- The ablation is *worse* than the fixed level. The remaining error therefore comes from where the ridge is traced, not from the choice of height; at the fixed level 12 mm from the occlusal plane the jaw outline is cleaner than at the tooth-site level.
- The upper jaw is the weak spot. The maxillary ridge is thinner and merges with the palate and sinus floor.

**Nerve: held-out, 31 scans, 62 canals** (canal length 57–110 mm; the per-canal measures are averaged over canals).

| Clicks | Mean dist. (median) | Symmetric mean | HD95 (median) | Hausdorff | ≤ 1 mm | ≤ 2 mm | In canal mask | Canals with mean ≤ 2 mm |
|---|---|---|---|---|---|---|---|---|
| **2, exact ends** | **1.56 mm** (1.38) | 1.59 | 3.48 (3.23) | 4.36 | 46% | **74%** | 43% | 51 / 62 |
| 2, ~1 mm click error | 1.54 (1.29) | 1.57 | 3.45 (3.14) | 4.35 | 46% | 75% | 42% | 50 / 62 |
| **3, ends + middle** | **1.34** (1.15) | 1.39 | 3.31 (3.16) | 4.20 | 52% | **80%** | 49% | 55 / 62 |
| *Baseline: straight line, 2 clicks* | 7.66 (7.73) | 7.73 | 11.03 | 11.23 | 5% | 10% | 4% | 0 / 62 |

- All 62 canals produced a path (no failures). Median run time was 4.2 s per canal in Node; it is similar in the browser.
- A simulated click error of about 1 mm changed nothing measurable. The path snaps back into the canal.
- The worst canals had a mean distance of 3.4–4.2 mm (Patient_150, 060, 126, 024). Seven canals were above 3 mm with two clicks, and three with three clicks. Adding a click where the path drifts is the intended fix.
- *In canal mask* is low (43–49%) even when the distance is small. The expert masks are thin (the canal is ~2–3 mm wide), so a path running about 1 mm off the centre line is often just outside the mask. Read it together with the distance columns.
- **Classical baseline, development only.** On the development scans, the same minimal path with a classical hand-made cost (dark-tube Hessian response plus darkness) did worse than a straight line, at about 6.5 mm mean. That was the reason for the learned cost. It was not run on the test set: with that cost the path search explores almost the whole box, and a single test canal had not finished after 36 minutes, so the run was stopped.
- Development scans, for comparison (two exact clicks): 1.58 mm mean, 74% within 2 mm. The test result matches it, so the model selection did not overfit the 5 development scans.

### 7.5 Limitations

- **The clicks are simulated, not real.** A real user clicks less precisely than the reference endpoints; the 1 mm click-error variant estimates how sensitive the result is to that.
- **The reference centrelines** come from expert masks via our own centreline step. No expert traced them.
- **The arch reference** consists only of missing-tooth sites, mostly molars and premolars. The front teeth and the upper jaw are less tested, and the upper jaw is clearly weaker.
- **Small model, one dataset.** The nerve model was trained on 13 scans from a single public dataset (one scanner model). Other scanners, small fields of view, bifid canals and poorly corticated canals may do worse. One development scan with an unusual grey scale was a clear failure case (mean 2.6–2.9 mm).
- **Known failure mode:** in low-contrast canals the path can cut through trabecular bone. The user must scroll through the panoramic and cross-sections and correct it.
- **The arch depends on a visible occlusal plane.** Edentulous jaws, heavy metal artefacts and unusual head positions can mislead it. *Other jaw* and manual drawing are always available.
- **Not a medical device.** These are drafting aids. Every distance the app shows still depends on the user checking the arch and the canal.

### 7.6 Reproduce

```bash
# arch: stream the Feng cases into a small cache (0.5 mm volume + annotations), then evaluate
node tools/validate-arch.mjs make-cache arch-cache K02,K03,K04,K05,K06,K07,K08,K09,K10,K12,K13,K14,N01,N02,N04,N05,N06,N07,N08,M05,M09,M13,M17,M21,M25,M29,M33,M37,M41,M49,M53
node tools/validate-arch.mjs cache arch-cache all validation/arch-test.jsonl
# nerve: download PMCanalSeg skull images + lower-canal labels, crop and cache; train; evaluate (resumable)
node tools/validate-nerve.mjs make-cache pmc-train Patient_009,Patient_015,...,Patient_081
node tools/train-canal.mjs pmc-train all pmc-dev all > model.json     # pmc-dev: Patient_001..005, for the validation loss only
node tools/validate-nerve.mjs make-cache pmc-test Patient_006,Patient_012,...,Patient_186
VARIANTS=exact,click1mm,mid,straight node tools/validate-nerve.mjs cache pmc-test all validation/nerve-test.jsonl
```
Each command prints the summary tables used above. Raw per-site and per-canal results are in [`validation/arch-test.jsonl`](validation/arch-test.jsonl) and [`validation/nerve-test.jsonl`](validation/nerve-test.jsonl). No scans are stored in this repository. Delete the caches afterwards.

---

## 8. Draft full surgical guide: mesh checks (2026-12-12)

**What is built.** The guide is a signed distance field to the aligned intraoral scan on a 0.25 mm grid. From it, the app builds:
- a shell (gap 0.1 mm, thickness 2.5 mm by default) limited to the implant region along the arch
- a solid support cylinder around each sleeve
- a bore for the metal sleeve
- optional inspection windows.

Marching tetrahedra turn the field into triangles, which gives a closed, consistently oriented surface. Every build is checked with these counts: open edges, non-manifold edges, connected pieces, Euler number and signed volume. Loose fragments from scan noise are removed and reported.

**Synthetic test** (`node tools/test-guide.mjs`). The scan is a U-shaped arch of open-bottomed cylindrical "teeth" with one tooth missing. It passed every check:
- watertight, manifold, one piece, with positive volume
- the bore is open on the implant axis and just inside the sleeve radius
- the sleeve support is solid around the bore
- the shell covers the neighbouring tooth
- no guide vertex lies inside a tooth: the deepest is 0.01 mm, against a 0.125 mm half grid cell.

The build took 1.5 s.

**On the sample scan in the browser.** The intraoral scan was simulated from the CBCT tooth surface, because no real intraoral scan of that patient exists. The guide was built in 2.6 s: 307,788 triangles, watertight, manifold, one piece (92 loose fragments totalling 1.6 mm³ were removed). Both exported STL files (CBCT LPS coordinates and intraoral-scan coordinates) were read back, their vertices welded by exact position, and checked again: watertight, manifold, one piece, same volume.

**Not shown.**
- **No real intraoral scan, printed guide or fit test was used.** Fit, seating, rigidity, the sleeve tolerance and the guide's accuracy on a patient are unknown.
- **Scan quality matters.** A real scan with holes or a jagged border can cause local defects; above the teeth this is guarded against.
- **It is a draft.** It must be checked and finished in guide-design software, and checked against the plan, before printing.
