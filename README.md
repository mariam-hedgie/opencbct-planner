<div align="center">

<img src="docs/mascot/favicon-source.png" width="96" alt="OpenCBCT Planner tooth mascot">

# OpenCBCT Planner

**A free, open-source dental implant planner that runs in your browser. Your scans never leave your computer.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-live-brightgreen.svg)](https://mariam-hedgie.github.io/opencbct-planner/)
![Offline](https://img.shields.io/badge/works-offline-informational.svg)
![Scans stay local](https://img.shields.io/badge/scans-stay%20local-informational.svg)
![Single file](https://img.shields.io/badge/install-none-informational.svg)

[**Try it now**](https://mariam-hedgie.github.io/opencbct-planner/) · [Quick start](#quick-start) · [Features](#features) · [How to plan](#how-to-plan-an-implant) · [Report a bug](https://github.com/mariam-hedgie/opencbct-planner/issues)

<img src="docs/img/overview.png" alt="OpenCBCT Planner showing a real public CBCT with a planned implant, the nerve canal and bone measurements">

<sub>The built-in sample plan: a real, public CBCT with implant #36 planned beside the traced nerve canal (yellow).</sub>

</div>

> [!WARNING]
> **Not a medical device.** OpenCBCT Planner is a planning and education aid. Check every plan against the scan, and in cleared software, before surgery or making a surgical guide.

## Contents

- [Why OpenCBCT Planner](#why-opencbct-planner)
- [Quick start](#quick-start)
- [Features](#features)
- [How to plan an implant](#how-to-plan-an-implant)
- [Exports](#exports)
- [Supported scans](#supported-scans)
- [Privacy](#privacy)
- [Validation](#validation)
- [Development](#development)
- [Roadmap](#roadmap)
- [License and citation](#license-and-citation)
- [Acknowledgements](#acknowledgements)

## Why OpenCBCT Planner

Many clinic viewers can show a CBCT, but they don't export the plan, and full planning suites are expensive. OpenCBCT Planner gives a dentist the core planning workflow for free:

- **Nothing to install.** It's one HTML file. Open the website, or double-click the file offline.
- **Private by design.** The page can't send data anywhere (`connect-src 'none'`), so a scan you open stays on your computer. The online site only loads one anonymous visit-counter image ([details](#privacy)).
- **Open formats out.** PDF report, JSON plan, CSV, and STL models that line up with the scan in other software.

## Quick start

**Online:** open **https://mariam-hedgie.github.io/opencbct-planner/**. It starts with a sample plan on a real public scan. Click **Open folder…** to load your own scan instead.

**Offline:**
```bash
git clone https://github.com/mariam-hedgie/opencbct-planner.git
cd opencbct-planner
open index.html        # or double-click it
```
Or download just [`index.html`](https://raw.githubusercontent.com/mariam-hedgie/opencbct-planner/main/index.html) (right-click → Save As). On its own it shows a synthetic sample jaw; the real sample scan needs the `demo/` folder next to it.

**Offline download:** get `OpenCBCT-Planner-v1.0.0.zip` from [Releases](https://github.com/mariam-hedgie/opencbct-planner/releases), unzip it anywhere and double-click `index.html`. It holds the app, the real sample scan and the licenses.

**Install as an app (Chrome, Edge, Safari):** open the website, then choose **Install** in the address bar (Chrome/Edge) or **File → Add to Dock** (Safari). It gets its own window and icon and starts without internet; it updates itself the next time it starts online. The service worker behind this ([`sw.js`](sw.js)) only caches the app's own files; the page still cannot send anything anywhere.

<sub>Why not an Electron or Tauri installer? The app is one HTML file that already runs offline in any browser, so a native wrapper would add a 100+ MB download (Electron), code signing and per-OS builds, and no feature the browser lacks. The installable web app and the zip cover offline use for free.</sub>

> [!TIP]
> In the sample plan's cross-section view, drag implant #36 toward the yellow nerve. Within 2 mm the badge turns orange (**CHECK**); if they overlap it turns red (**CONFLICT**).

<details>
<summary><b>More sample data</b></summary>

| Option | What you get | How |
|---|---|---|
| **Sample plan** | A real public CBCT (missing lower-left molar) with the arch, nerve and one implant planned | Opens automatically, or click **Sample plan** |
| **Synthetic DICOM** | A 90-slice DICOM series with known bone and nerve positions | `node tools/make-test-dicom.mjs sample-dicom`, then **Open folder…** |
| **Full real scans** | Anonymized scans from KaVo, NewTom and Meyer scanners (CC BY 4.0) | `node tools/fetch-sample-case.mjs M01` (~80 MB). Also `K01` (~180 MB) and `N01` (~360 MB) |

The scripts need [Node.js](https://nodejs.org) 18+. Add `#empty` to the address to start with a blank page.
</details>

## Features

| | |
|---|---|
| **Viewing** | Panoramic along the arch, cross-sections (1, 3 or 5 at once), axial, coronal, sagittal, an implant-centred view, and **3D** |
| **Suggestions** | **Suggest arch** (classical image analysis) and **Suggest nerve path** (a small learned model plus a shortest path between your clicks) as previews you accept or discard; accuracy on held-out public scans in [VALIDATION.md](VALIDATION.md#7-arch-and-nerve-canal-suggestions-technical-report-2026-12-11) |
| **Planning** | Trace the nerve canal; place, tilt and lock implants; set one parallel to another; virtual crowns with "aim implant at crown" |
| **Safety checks** | Live nerve clearance and implant spacing with **OK / CHECK / CONFLICT** badges |
| **Bone check** | Automatic bone height, ridge width at 1/3/5 mm and buccal/lingual wall thickness, with warnings |
| **Measuring** | Distance, angle, curved length, density, area and notes |
| **Implant library** | Osstem TS III, TS IV, SS III, MS and Hiossen ET III / ET IV sizes from the 2025-26 catalogs, with a warning for sizes that aren't sold; any other brand by size |
| **Intraoral scans** | Import STL/PLY, align with 3+ matching points, refined automatically on the tooth surfaces |
| **Surgical guides** | Export guide sleeves as STL, or build a draft **full guide**: a shell over the aligned intraoral scan with a sleeve hole on each implant axis and optional inspection windows, exported as a watertight, manifold STL. It must be checked and finished in guide-design software before printing |
| **Cross-check** | Report worksheet to compare each value with DS Core or other clinic software |
| **Saving** | Autosaves in the browser; optional live save to a folder (Chrome/Edge) |

## How to plan an implant

<img src="docs/img/implant-panel.png" width="240" align="right" alt="Implant panel with Osstem sizes, tilt controls, nerve clearance and automatic bone measurements">

1. **Open the scan.** Click **Open folder…** and pick the CBCT export folder, or drag in a folder, files or a ZIP.
2. **Draw the arch.** On the *axial* view, click 5–8 points along the middle of the jaw from one side to the other, then press <kbd>Enter</kbd>. Or pick the jaw and click **Suggest arch**, check the dashed green curve, and **Accept** it.
3. **Trace the nerve.** Click along the canal on the *panoramic* and *cross-section* views. Or click just its two ends (near the mental and mandibular foramina) and press **Suggest nerve path**; scroll through the views to check the dashed path before you **Accept** it.
4. **Place the implant.** Click where its top should go (the cross-section view works best). Drag the cyan (top) or pink (tip) handle to angle it, and pick the system, diameter and length.
5. **Check it.** Watch the badge and the automatic bone values. The panel warns about a thin buccal wall, a narrow ridge, or an implant longer than the bone.
6. **Export** the report and files ([below](#exports)).

<br clear="right">

<details>
<summary><b>Measuring, crowns, 3D and intraoral scans</b></summary>

- **Measure:** the **Distance, Angle, Curve, Density, Area** and **Note** buttons (keys <kbd>R</kbd> <kbd>G</kbd> <kbd>P</kbd> <kbd>D</kbd> <kbd>O</kbd> <kbd>T</kbd>). Click **show** next to a measurement to jump back to it.
- **Virtual crown:** in the implant panel, click **Add virtual crown**, drag it into place, then **Aim implant at crown**.
- **3D:** choose **3D** in the lower-right view. Drag to rotate, <kbd>Shift</kbd>-drag to pan, scroll to zoom.
- **Intraoral scan:** click **Import intraoral scan**, then **Align (pick points)**. Click a spot on the pink scan, then the same spot on the CBCT, three or more times (cusp tips work well), and click **Finish**. The fit is refined automatically and its error is shown.
- **Full guide (experimental):** with the arch, the implants and an aligned intraoral scan, open **Guide sleeves**, set your sleeve size, the guide thickness, the gap to the teeth and how far the guide extends, then click **Build guide** (a few seconds). The panel reports the mesh check (watertight, manifold, one piece). **Export guide STL** writes it in CBCT (LPS) coordinates and in the intraoral scan's own coordinates. It is a draft: check its fit, thickness, seating and sleeve size in guide-design software before printing.
- **Saving:** the plan autosaves in the browser for each scan; <kbd>Ctrl/⌘</kbd>+<kbd>S</kbd> saves right away. **Save to folder** (Chrome/Edge) keeps a `.json` file up to date in a folder you pick.
</details>

## Exports

| File | Use |
|---|---|
| **Report / PDF** | Printable plan with images, measurements and the cross-check worksheet |
| **Plan (`.json`)** | The full plan; open it again later to keep working |
| **CSV** | Implant table for spreadsheets |
| **STL** | Implants and nerves in DICOM patient coordinates (LPS, mm); they line up with the scan in 3D Slicer or Blender |
| **Guide sleeves (`.stl`)** | Sleeve cylinders on each implant axis. Set your guided kit's sleeve size first. Design the guide itself in guide software such as Blue Sky Plan, exocad or the free BDENTAL add-on for Blender. |
| **Full guide (`.stl`)** | Experimental draft guide: shell over the aligned intraoral scan with sleeve holes, watertight and manifold (checked when built; tested by `tools/test-guide.mjs`). Check and finish it in guide-design software before printing. |
| **PNG** | Images of each view |

Patient name and ID are left out of exports unless you tick "Include patient name/ID in exports".

## Supported scans

- Uncompressed DICOM (explicit and implicit VR), single-frame series and enhanced multi-frame
- Compressed DICOM: JPEG 2000 (including HTJ2K), JPEG-LS, JPEG Lossless, RLE and 8-bit JPEG. Lossless formats are tested pixel-for-pixel against GDCM; lossy files open with a warning
- Not supported: 12-bit lossy JPEG and color images

## Privacy
- **Your scans never leave your computer.** The app is blocked from making network connections (`connect-src 'none'`). Images, patient details and plans stay in your browser.
- **Visit counter (online site only).** When you open the app at mariam-hedgie.github.io, it requests one tiny image from [GoatCounter](https://www.goatcounter.com) so I can see how many people use the app. That request carries the page address, the site you came from, your screen width and your browser type, plus your IP address, as every web request does. GoatCounter uses no cookies and says it doesn't store IP addresses. It sends nothing about your scan or what you do in the app. It's skipped if your browser sends Do Not Track or Global Privacy Control, and any ad blocker stops it. The **downloaded `index.html` has no counter.**
- **Feedback and error reports are sent only by you.** *Help & feedback → Report a problem / feedback* opens your email app, and *Open GitHub issue* opens a pre-filled issue. Both first show you the report and let you edit it. It contains the app version, browser, scan format and size (for example JPEG 2000, 512 slices, 0.2 mm voxels), error messages, recent steps, and simple counts such as "implants placed: 5". Before you see it, patient names, IDs, dates, DICOM UIDs, file and folder names and plan positions are removed. **GitHub issues are public**, so don't attach screenshots of patient scans.
- The usage counts are stored in your browser (`localStorage`) and leave your computer only inside a report you send.
- **Installed app.** The service worker ([`sw.js`](sw.js)) keeps a copy of the app's own files (the page, icons, sample scan) in your browser and refreshes them from the same website when you're online. It handles no other requests and never sees your scans.
- There's no account, cookie or ad tracking. Decoders and the sample scan are bundled with the page, so nothing else is downloaded while you use it.

## Validation

Tested on 37 real dental CBCT scans from three scanner brands (KaVo, NewTom, Meyer): all 37 loaded, and coordinates matched expert 3D Slicer annotations at 58 of 58 sites. Compressed formats decode pixel-for-pixel identical to GDCM. The automatic bone measurements were checked on one real site so far. On held-out public scans, **Suggest arch** passed a median 1.69 mm from 44 expert-marked implant sites (31 scans) and **Suggest nerve path** stayed a mean 1.56 mm from 62 expert-segmented canals (31 other scans; 1.34 mm with a third click). The draft guide is checked watertight and manifold on synthetic teeth, but has not been printed or fitted. Method, results and limits are in [VALIDATION.md](VALIDATION.md).

## Development

There is no build step: everything lives in `index.html`.

```bash
node tools/make-test-dicom.mjs test-dicom/explicit     # synthetic DICOM series (no patient data)
node tools/test-parser.mjs test-dicom/explicit         # parser and geometry test
python3 -m http.server 8000                            # then open http://localhost:8000
```

<details>
<summary><b>Project layout</b></summary>

| Path | What it is |
|---|---|
| `index.html` | The whole app |
| `demo/` | The real sample scan (7 MB), rebuilt by `tools/make-demo-scan.mjs` |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installable offline app (web app manifest, service worker, icons) |
| `tools/` | Test-data generators, tests (`test-parser.mjs`, `test-guide.mjs`), validation (`validate-arch.mjs`, `validate-nerve.mjs`, `train-canal.mjs`), codec bundler (`vendor-codecs.mjs`), release zip (`make-release.sh`) |
| `vendor/licenses/` | Licenses of the bundled decoders |
| `docs/` | Screenshots and the mascot |
| `AUDIT.md`, `VALIDATION.md` | Design review and test results |
</details>

Bug reports and pull requests are welcome in [Issues](https://github.com/mariam-hedgie/opencbct-planner/issues).

## Roadmap

- [x] Compressed DICOM, measuring tools, bone check
- [x] 3D view, intraoral-scan alignment, guide sleeves
- [x] Offline install: installable web app (PWA) and a release zip (no Electron/Tauri needed)
- [x] Draft full surgical-guide design (shell + sleeve holes + inspection windows, watertight STL)
- [x] Assisted arch and nerve detection (classical arch finder; small learned nerve-canal model), validated on held-out public scans

## License and citation

© 2026 Mariam Husain. Released under the [MIT License](LICENSE): you may use, change and share it, including commercially, as long as you keep the copyright notice and license text.

If you use it in research, teaching or another project, please credit **"OpenCBCT Planner by Mariam Husain"** and link to this repository. GitHub's **Cite this repository** button (from [`CITATION.cff`](CITATION.cff)) gives a ready-made citation.

## Acknowledgements

- **Sample scan:** case M01 from Feng L., Li Z., Gu Q., Wang Y., Yu X., *Adults' dental cone beam computed tomography images dataset for detecting and classifying missing teeth*, Science Data Bank 2026, [doi:10.57760/sciencedb.26465](https://doi.org/10.57760/sciencedb.26465) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). For the demo it was stripped of all header data, cropped, downsampled 2× and rounded, so it is coarser than the original. The plan drawn on it is ours, not part of the dataset.
- **Decoders:** OpenJPEG (BSD-2-Clause) and CharLS (BSD-3-Clause), via Cornerstone's WebAssembly builds (MIT).
- **Implant sizes:** Osstem Europe 2025-26 and Hiossen 2026 catalogs. Osstem and Hiossen are trademarks of their owners; this project is not affiliated with them or with Dentsply Sirona.

Full credits are in [CREDITS.md](CREDITS.md).
