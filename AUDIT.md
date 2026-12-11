# OpenCBCT Planner: audit, plan, devil's advocate

**The problem.** Mom's CBCT scans are stuck in DS Core (Dentsply Sirona's cloud platform). She can look at them there, but she can't take an implant plan out. She wants three things:

1. Open the DICOM files on her own laptop.
2. Plan Osstem implants: position, angle, nerve clearance.
3. Export the plan (to a lab, to other software, or as a printed report).

The tool should be open source, easy to install, and have a web page.

> **Read this first.** Implant planning software that drives surgery is a regulated medical device: FDA Class II in the US, MDR in the EU. What we build here is a **planning and discussion aid**. Every plan must be checked against the scan by the dentist, and in cleared software, before anyone drills or orders a surgical guide. Every screen and export of the app says this.

---

## 1. Audit of existing tools

### A. Open-source tools

| Tool | What it is | Strengths | Weaknesses for Mom's use |
|---|---|---|---|
| **3D Slicer** (BSD-style license) + dental extensions (SlicerCMF, SlicerAutomatedDentalTools) | Research-grade medical imaging platform | Extremely capable: MPR, segmentation, 3D models, STL export, Python scripting, AI dental segmentation, large community, active since 2000s | Huge (≈1 GB install) and steep learning curve. It's radiology and research oriented, with no out-of-the-box "draw the arch, get a panoramic, drop an Osstem implant" flow. A clinician needs training. |
| **Slicer-FSP (Free Surgical Planner)** ([Zenodo](https://zenodo.org/records/18596637), [preprint](https://sciety.org/articles/activity/10.21203/rs.3.rs-8876559/v1), [code](https://github.com/dnt102/Slicer-FSP)) | 2026 customization of Slicer for oral-surgery and implant planning | Closest open-source match: CBCT prep, AI segmentation, implant planning, export | Very new. The preprint isn't peer-reviewed. Inherits all of Slicer's weight and complexity. Its long-term maintenance is unknown. |
| **BDENTAL** ([GitHub](https://github.com/hugog4/BDENTAL)) / **ODent** | Blender add-ons for CBCT visualization and surgical-guide design | Blender is free and excellent at meshes, so guide design is possible | You must learn Blender, which is very hard for a dentist. Blender add-ons are GPL. They are visualization and mesh tools more than a dental planning UX. Not a medical device. |
| **Kitware VolView** implant demo ([blog](https://kitware.com/implant-planification-with-volview)) | Web-based volume viewer (Apache-2.0) customized for implants | Runs in the browser and drag-and-drop loads DICOM. Proves web-based implant planning is feasible. | A demo or customization project, not a maintained dental product. No Osstem library and no dental report. |
| **OHIF Viewer + Cornerstone3D** (MIT) | The leading open-source web DICOM viewer stack | Best-in-class web DICOM: WASM codecs for every compressed transfer syntax, MPR, measurement tools, great engineering | Built for hospital radiology with a PACS/DICOMweb server. No dental arch, panoramic, cross-sections or implants. Heavy build toolchain. |
| **Weasis** (EPL-2.0 / Apache-2.0) | Java desktop and web-launched DICOM viewer | Mature, cross-platform, MPR, handles almost any DICOM, used in hospitals | No implant planning. Java install. Radiology UX. |
| **Horos** (LGPL) | macOS fork of OsiriX | Free, fast, powerful on Mac | Mac-only. Radiology UX. Development has slowed. No implant tools. |
| **InVesalius** (GPL-2.0, CTI Brazil) | 3D reconstruction from CT/CBCT | Easy 3D bone surface, STL export, cross-platform | No implant planning, panoramic or nerve tools. |
| **DWV** (GPL-3.0) | Pure-JavaScript DICOM web viewer | Tiny, zero-install, works offline | Basic 2D viewer. Its GPL would force our app to be GPL if we copied code. |
| **Academic planners** (P3Dental at PUCRS; the 2012 "open source system for implant planning" accuracy study in *IJOMI*) | University research prototypes | They showed open source can reach clinically comparable accuracy | **Abandoned.** Code is hard to find or no longer builds. This is the most common way open-source medical tools die. |

### B. Free-but-closed and commercial tools (the bar we're measured against)

| Tool | Strengths | Weaknesses |
|---|---|---|
| **Blue Sky Plan** (Blue Sky Bio) | Free to plan. Real implant libraries (Osstem included). Guide design. The de-facto "free" dental planner. | **Exports cost money**: guide STL export is pay-per-case, about $11+ per case or packs like 5 cases for $138 ([store](https://blueskybio.com/store/stl-case-export), [pricing](https://blueskybio.com/pages/stl-case-export)). **Windows-only** for new versions; the last Mac version is 4.7.5 ([download page](https://blueskybio.com/pages/download-planning-software-mac)). Closed source. |
| **Osstem OneGuide / In2Guide**, coDiagnostiX, DTX Studio Implant, exoplan ([exocad](https://exocad.com/exoplan)), RealGUIDE | Cleared medical devices, full implant and sleeve libraries, guide manufacturing workflows | Expensive licenses or dongles, and vendor lock-in |
| **DS Core** (Dentsply Sirona) | Cloud viewing of 3D data, works with third-party scanners ([DS Core](https://dentsplysirona.com/dscore)) | Cloud and subscription. In Mom's experience it **won't let her export what she plans**. I couldn't find public documentation of the exact limit, so that rests on her experience. |

### C. Patterns: what went wrong in others, and what we do instead

1. **Built for radiologists, not dentists.** Generic viewers have no arch curve, panoramic, cross-sections or implant library. → We build the dental workflow first: *arch → panoramic → cross-section → nerve → implant → report*.
2. **Installation friction.** Java, 1 GB installers, Windows-only builds. → v1 is **one HTML file** that runs offline in any modern browser (Mac, Windows, Chromebook). It's the same file as the web page.
3. **Export paywalls and lock-in.** → Exports are free and in open formats: JSON plan, CSV, STL (implants and nerves in DICOM patient coordinates), and a printable PDF report.
4. **Privacy problems from cloud uploads.** → Nothing leaves the computer. The page's Content-Security-Policy blocks all network connections (`connect-src 'none'`), so even the hosted web page can't upload a scan. You can check this in the source.
5. **Academic abandonware.** → No server, no build step and no dependencies, so the app keeps working even if nobody touches it for years. MIT license.
6. **Compressed DICOM breaks small viewers.** → v1 handles the uncompressed transfer syntaxes and deflate, ZIP archives, folders, and single-frame and multi-frame files. It shows a clear message for JPEG/JPEG2000 files. v2 adds the MIT-licensed Cornerstone WASM codecs.
7. **CBCT grey values aren't Hounsfield units, but tools present them as HU.** → We label them "grey value (not HU)" everywhere.

---

## 2. What we take from others, and how we credit them

| Idea | From | How it's used | Credit |
|---|---|---|---|
| Arch curve → panoramic reformat → perpendicular cross-sections | Clinical standard (Blue Sky Plan, coDiagnostiX, Slicer CMF workflows) | Re-implemented from scratch, no code copied | CREDITS.md + About box |
| Browser-only, local-file DICOM loading | DWV, VolView, OHIF | Our own parser, written against the DICOM standard (PS3.5). No GPL code copied. | CREDITS.md |
| WASM codecs for compressed DICOM (v2) | cornerstonejs/codecs (MIT) | Planned dependency, license kept intact | CREDITS.md + bundled LICENSE |
| Implant safety envelope + nerve clearance warning (2 mm default) | Common clinical rule of thumb, shown in Slicer-FSP and BSP | Configurable margin | CREDITS.md |
| Osstem implant dimensions | Osstem public catalog | Editable library, every entry marked "verify against current catalog" | Trademark notice: "Osstem is a trademark of Osstem Implant Co. Not affiliated." |
| STL export in DICOM patient coordinates | Slicer's convention (LPS) | So plans line up when imported into Slicer, Meshmixer or Blender | CREDITS.md |

**License choice:** MIT. It's compatible with taking ideas from everyone and code from the MIT, BSD and Apache projects. We **do not copy GPL code** (DWV, InVesalius, BDENTAL) so the license stays simple.

---

## 3. Plan

**v1 (built now): `index.html`, a single file that is both the download and the web page.**
- Load: files, folder, drag-and-drop, ZIP. Uncompressed and deflated DICOM, single-frame series and enhanced multi-frame. Built-in synthetic demo jaw, so the site can be tried without patient data.
- Views: axial, panoramic (curved, adjustable slab and focal-trough offset), cross-section perpendicular to the arch, coronal/sagittal. Window/level, zoom, pan, scrolling.
- Dental tools: arch drawing, nerve (inferior alveolar canal) tracing with adjustable radius, ruler.
- Implants: Osstem library (TS III SA, TS III BA, SS III SA, MS), or any custom diameter and length. Place, drag head or apex, tilt mesio-distal or bucco-lingual, change depth. Live **nerve clearance** and **implant-to-implant distance** with warnings, a safety envelope, and angulation.
- Export: plan JSON (re-loadable), CSV, STL (implants + nerves in DICOM LPS mm), printable report with screenshots, PNG views. Autosaves in the browser per study.

**v2 (desktop app + website)**
- GitHub repo + GitHub Pages (the web page) + a **Tauri** wrapper, giving roughly 10 MB Mac and Windows installers. The same HTML/JS runs inside.
- Compressed DICOM via cornerstonejs/codecs (JPEG lossless, JPEG-LS, JPEG 2000).
- 3D view (vtk.js, BSD), a semi-automatic nerve canal tracker, and import of an intraoral scan STL to plan prosthetically (crown-down).

**v3**
- Surgical-guide sleeve export, AI-assisted arch and nerve detection, and comparing measurements against DS Core on the same scans.

---

## 4. Devil's advocate → defense

| # | Devil's advocate | Defense |
|---|---|---|
| 1 | **"This is an unregulated medical device. If a nerve gets hit, you're liable."** | **Accept and mitigate.** The app is labeled a planning and education aid, not for diagnosis or guide fabrication. The disclaimer is on every report and export. No surgical-guide export in v1. The README tells users to verify in cleared software (e.g. Osstem OneGuide or Blue Sky Plan) before surgery. The value is *exporting and communicating* a plan, not replacing clinical judgment. |
| 2 | **"Just use Blue Sky Plan or 3D Slicer. Why build anything?"** | **Partial rebuttal.** BSP is Windows-only for current versions and charges per export. Slicer is powerful but far too complex for a quick plan. **Partial acceptance:** for guides, BSP is still the right tool. Our STL/JSON export is designed so a plan made here can be imported elsewhere. |
| 3 | **"Browsers can't handle a 500 MB CBCT."** | **Mostly rebuttal.** A typical dental CBCT is 400–600 slices of 16-bit data, about 200–500 MB, which modern Chrome, Safari and Edge handle as one typed array. **Acceptance:** for very large scans, v2 adds a downsample-on-load option, and the desktop wrapper lifts the limit. |
| 4 | **"Many scanners export JPEG 2000 / lossless-JPEG DICOM. v1 will fail on those."** | **Accept.** v1 detects this and tells the user exactly what to do ("re-export as uncompressed / 'DICOM 3.0 standard'"). v2 bundles the MIT WASM codecs that OHIF uses. |
| 5 | **"Your Osstem dimensions could be wrong, and then the plan is wrong."** | **Accept.** The library is editable JSON in the app. Every entry is flagged "verify against the current Osstem catalog". Any diameter and length can be typed in. The implant drawn is a simplified tapered body, not the CAD model, and the UI says so. |
| 6 | **"Measurements could be off: anisotropic voxels, irregular slice spacing, tilted orientation."** | **Rebuttal with checks.** Spacing comes from the actual slice positions (ImagePositionPatient), not the nominal thickness. Irregular spacing triggers a visible warning. Verified on a synthetic phantom with known geometry. **Acceptance:** v2 adds a "compare with DS Core" checklist (measure the same bone height in both). |
| 7 | **"CBCT grey values aren't HU, so 'bone density' numbers are misleading."** | **Accept.** We show "mean grey value (not HU)" only as a relative comparison and never call it density. |
| 8 | **"Manual nerve tracing is error-prone."** | **Accept.** There's a default 2 mm safety envelope, red warnings, and an adjustable nerve radius. Semi-automatic tracing comes in v2. A traced nerve is still drawn by the clinician, as in every commercial planner. |
| 9 | **"Patient data in a web app is a privacy risk."** | **Rebuttal.** There's no server. The CSP blocks every network request, and the files are read with the browser's local File API. Patient name is excluded from exports unless ticked. |
| 10 | **"A single HTML file with no framework will become unmaintainable."** | **Partial accept.** It's the right choice for v1: zero install and can't break. v2 splits it into ES modules with tests, still with no build step. |
| 11 | **"Built for one user, it'll be abandoned like the academic ones."** | **Accept the risk, design around it.** No server costs, no dependencies to rot, open formats. Even if abandoned, the file keeps working and the exported plans stay readable. |
| 12 | **"It was written with an AI. How do you know it's correct?"** | **Accept.** Correctness is shown by tests, not trust. There's a synthetic phantom with a known nerve and known bone dimensions, and a DICOM test series round-tripped through the parser. Mom should cross-check the first few plans against DS Core measurements. |

---

## Sources
- [Slicer-FSP on Zenodo](https://zenodo.org/records/18596637) · [Slicer-FSP preprint](https://sciety.org/articles/activity/10.21203/rs.3.rs-8876559/v1)
- [BDENTAL](https://github.com/hugog4/BDENTAL) · [ODent listing](https://www.itechguides.com/products/odent/)
- [Kitware VolView implant planification](https://kitware.com/implant-planification-with-volview)
- [Open-source implant planning accuracy study, IJOMI 2012](https://admin.quintessence-publishing.com/deu/en/article/845864/the-international-journal-of-oral-maxillofacial-implants/2012/01/accuracy-of-a-newly-developed-open-source-system-for-dental-implant-planning)
- [P3Dental (PUCRS)](https://repositorio.pucrs.br/dspace/bitstream/10923/21420/2/Threedimensional_virtual_preoperative_implant_planning_P3Dental_using_computed_tomography_images.pdf)
- [Blue Sky Plan STL export pricing](https://blueskybio.com/pages/stl-case-export) · [store](https://blueskybio.com/store/stl-case-export) · [Mac version note](https://blueskybio.com/pages/download-planning-software-mac)
- [DS Core](https://dentsplysirona.com/dscore) · [DS Core imaging](https://www.dentsplysirona.com/en/explore/x-ray-solutions/product-topics/ds-core-imaging.html)
- [Osstem TS III SA listing](https://www.medicalexpo.com/prod/osstem-implant/product-128462-980789.html) · [FDA K222778](https://fda.innolitics.com/device/K222778)
