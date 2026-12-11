# OpenCBCT Planner

A free, open-source DICOM viewer and dental implant planner. It's **one file** (`index.html`) that runs in any modern browser and works offline. Your scans never leave the computer.

> **Not a medical device.** It's a planning and education aid. Verify every plan against the scan, and in cleared software, before surgery or surgical-guide fabrication.

**Use it online:** https://mariam-hedgie.github.io/opencbct-planner/ · **Live demo with a real scan:** https://mariam-hedgie.github.io/opencbct-planner/#demo
The page is blocked from all network connections (`connect-src 'none'`), so scans you open there stay on your computer. The online site counts visits anonymously; see [Privacy](#privacy).
**Or offline:** download [`index.html`](https://raw.githubusercontent.com/mariam-hedgie/opencbct-planner/main/index.html) (right-click → Save As) and double-click it. No install needed.

![OpenCBCT Planner: panoramic, axial, cross-section and sagittal views with two planned Osstem implants and both nerves traced](docs/img/overview.png)
<sub>An earlier sample plan on a synthetic jaw (no patient data): curved panoramic on top; axial with the arch curve, cross-section across the jaw, and sagittal below. Implants are blue, with green safety envelopes; nerves are yellow.</sub>

<img src="docs/img/implant-panel.png" width="300" align="right" alt="Implant panel: Osstem system, diameter and length, tilt and depth controls, live nerve and neighbor clearance, free exports">

**What you can do**
- Open CBCT DICOM from a folder, files or a ZIP, all on your own computer
- Draw the arch to get a **panoramic** and **cross-sections** perpendicular to the jaw
- Trace the **nerve canal**
- Place **Osstem** implants (or any size) and drag them to angle them
- See live **nerve clearance** and **implant spacing**, with OK / CHECK / CONFLICT badges
- **Automatic bone check** for each implant: bone height to the nerve or border, ridge width at 1/3/5 mm, buccal/lingual wall thickness, with warnings
- **Measuring tools**: distance (ruler), angle, curved length, density (grey value), area, notes; serial cross-sections (3 or 5 at a time) and an implant-centred view that rotates around the implant
- **Osstem / Hiossen library** from the 2025-26 catalogs (TS III, TS IV, SS III, MS, ET III, ET IV) with a warning for sizes that aren't sold, plus implant lock and "parallel to" another implant
- **Virtual crown** and "aim implant at crown" for prosthetic-driven planning
- **3D view** of the jaw with implants, nerves, crowns and sleeves
- **Intraoral scan** (STL/PLY) import with point-pair alignment refined automatically on the tooth surfaces (ICP), shown in 3D and as an outline on the slices
- **Guide sleeves** exported as STL, in CBCT coordinates and in the intraoral scan's own coordinates, ready for guide-design software
- **DS Core cross-check** worksheet in the report to compare each value with the clinic's software
- Export for free: **PDF report**, **JSON** plan, **CSV**, **STL** (lines up with the scan in 3D Slicer or Blender), PNG

<br clear="right">

## Run it locally (with sample data)

**1. Get the code**
```bash
git clone https://github.com/mariam-hedgie/opencbct-planner.git
cd opencbct-planner
```

**2. Open it.** Double-click `index.html`. Nothing to install, and it works offline.

**3. Pick some sample data**

| Option | What you get | How |
|---|---|---|
| **A. Sample plan** (fastest) | A real, public CBCT (missing lower-left molar) with the arch, the left nerve canal and one implant already planned. It ships in `demo/` (7 MB); see [Sample scan](#sample-scan) | Click **Sample plan**, or open `index.html#demo` |
| **B. Synthetic DICOM scan** | A real DICOM series (90 slices) with known bone and nerve positions | `node tools/make-test-dicom.mjs sample-dicom`, then **Open folder…** → `sample-dicom` |
| **C. A real dental CBCT** | An anonymized patient scan plus expert missing-tooth markings (public dataset, CC BY 4.0) | `node tools/fetch-sample-case.mjs M01`: about 80 MB, takes about a minute. Then **Open folder…** → `sample-cbct-M01`. Use `K01` for KaVo (~180 MB) or `N01` for NewTom (~360 MB). |

Options B and C need [Node.js](https://nodejs.org) 18 or newer. If you downloaded only `index.html`, **Sample plan** falls back to a synthetic jaw; the real scan needs the `demo/` folder next to it. You can also serve the folder:
```bash
python3 -m http.server 8000
```
Then visit http://localhost:8000/#demo

**Try this:** in the sample plan's cross-section view, drag the body of implant #36 down toward the yellow nerve. Within 2 mm the badge turns orange (CHECK), and when they overlap it turns red (CONFLICT). Drag the cyan or pink handles to change its angle instead.

## Use it
1. Open the site above, or double-click your downloaded `index.html`. Click **Sample plan** to see a finished example. Chrome or Edge is recommended; Safari works too.
2. **Open folder…** and pick the CBCT export folder. You can also drag in the folder, the files, or a ZIP.
3. **Draw arch**: click 5–8 points along the middle of the jaw on the *axial* view, from one side to the other. Press Enter when done.
4. **Trace nerve**: click along the canal on the *panoramic* and *cross-section* views.
5. **Place implant**: click where the implant's platform should go (the cross-section view is best). Drag the cyan (head) or pink (apex) handles to angle it, or use the tilt and depth buttons. Pick the Osstem system, diameter and length.
6. Watch the badges: **OK**, **CHECK** (closer than the safety margin to the nerve, or less than 3 mm to the next implant) or **CONFLICT**. The implant panel also shows the automatic bone values and warns about a thin buccal wall, a ridge too narrow for the diameter, or an implant longer than the bone.
   - Measure with the **Distance, Angle, Curve, Density, Area, Note** buttons (keys R, G, P, D, O, T). Measurements are listed under the buttons; click "show" to jump back to one.
   - **Virtual crown**: in the implant panel click *Add virtual crown*, drag it into place, then *Aim implant at crown*.
   - **3D**: choose *3D* in the lower-right view. Drag to rotate, Shift-drag to pan, scroll to zoom.
   - **Intraoral scan**: *Import intraoral scan*, then *Align (pick points)*: click a spot on the pink scan, then the same spot on the CBCT, 3 or more times (cusp tips work well), and *Finish*. The fit is refined automatically and its error (RMS) is shown.
7. **Export**:
   - Report/PDF (print → Save as PDF)
   - `.json`, the full plan, which can be loaded back in
   - `.csv`
   - Guide sleeves `.stl` (under *Guide sleeves*: set the sleeve size and offset of your guided kit first). The surgical guide itself is designed in guide software (for example Blue Sky Plan, exocad, or the free BDENTAL add-on for Blender) on the intraoral scan, using these sleeves.
   - `.stl` of the implants and nerves in DICOM patient coordinates (LPS mm), which line up with the scan in 3D Slicer or Blender
   - PNG images

The plan autosaves in the browser for each scan; the note under the tooth mascot shows when it last saved. <kbd>Ctrl/⌘</kbd>+<kbd>S</kbd> saves right away.

**Save to folder** (Chrome / Edge): pick a folder once and the plan's `.json` file there is kept up to date as you work. After reopening the page, click **Reconnect folder** to allow it again. Safari and Firefox can't keep a folder in sync, so the button there downloads the plan file instead. The patient name goes into this file only if "Include patient name/ID in exports" is ticked.

### If the scan won't open
Compressed DICOM is supported: JPEG 2000 (including HTJ2K), JPEG-LS, JPEG Lossless, RLE, and 8-bit JPEG. The decoders are bundled inside `index.html`, so nothing is downloaded. Every lossless format is tested pixel-for-pixel against GDCM. Lossy files open with a warning. 12-bit lossy JPEG is not supported, and neither is color.

## Develop / test
```bash
node tools/make-test-dicom.mjs test-dicom/explicit            # synthetic DICOM series (no patient data)
node tools/make-test-dicom.mjs test-dicom/implicit implicit
node tools/test-parser.mjs test-dicom/explicit                # parser + volume test against known geometry
```
The built-in **demo jaw** button builds a synthetic mandible with a nerve canal and two edentulous gaps.

## Sample scan
The sample plan (`#demo`, **Sample plan** button) opens case **M01** from a public dataset:

> Feng L., Li Z., Gu Q., Wang Y., Yu X. *Adults' dental cone beam computed tomography images dataset for detecting and classifying missing teeth.* Science Data Bank, 2026. [doi:10.57760/sciencedb.26465](https://doi.org/10.57760/sciencedb.26465). Described in *Scientific Data* 13, 828 (2026). Licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Changes made for the demo, by `tools/make-demo-scan.mjs`: all DICOM header data removed (only the voxel grid's geometry is kept); cropped from 480×480 to 448×384 pixels per slice; downsampled 2× in every direction by averaging (0.27 × 0.27 × 0.25 mm → 0.53 × 0.53 × 0.50 mm voxels, 224×192×160); values clipped to −1000…3000 and rounded to 8-unit steps; then compressed into `demo/sample-scan-M01.js` (7.1 MB). The demo is therefore coarser than a real scan. The arch, nerve segment and implant in the sample plan were placed by us on this scan for illustration; they are not part of the dataset and are not a clinical plan. The file is loaded with a `<script>` tag, so the page still makes no network connections (`connect-src 'none'`).

## Privacy
- **Your scans never leave your computer.** The app is blocked from making network connections (`connect-src 'none'`). Images, patient details and plans stay in your browser.
- **Visit counter (online site only).** When you open the app at mariam-hedgie.github.io, it requests one tiny image from [GoatCounter](https://www.goatcounter.com) so I can see how many people use the app. That request carries the page address, the site you came from, your screen width and your browser type, plus your IP address, as every web request does. GoatCounter uses no cookies and says it doesn't store IP addresses. It sends nothing about your scan or what you do in the app. It's skipped if your browser sends Do Not Track or Global Privacy Control, and any ad blocker stops it. The **downloaded `index.html` has no counter.**
- **Feedback and error reports are sent only by you.** *Help & feedback → Report a problem / feedback* opens your email app, and *Open GitHub issue* opens a pre-filled issue. Both first show you the report and let you edit it. It contains the app version, browser, scan format and size (for example JPEG 2000, 512 slices, 0.2 mm voxels), error messages, recent steps, and simple counts such as "implants placed: 5". Before you see it, patient names, IDs, dates, DICOM UIDs, file and folder names and plan positions are removed. **GitHub issues are public**, so don't attach screenshots of patient scans.
- The usage counts are stored in your browser (`localStorage`) and leave your computer only inside a report you send.

## Validation
Tested on 37 real dental CBCT scans from 3 scanner brands (KaVo, NewTom, Meyer): 37/37 loaded, and coordinates agree with expert 3D Slicer annotations at 58/58 sites. See [VALIDATION.md](VALIDATION.md) for the method, results and limitations.

## Roadmap
See `AUDIT.md`:
- Done: 3D view, intraoral-scan import and alignment, guide sleeves, bone metrics, measurement tools
- Next: desktop installers, full guide-shell design, AI-assisted nerve and arch detection

License: MIT · Credits: `CREDITS.md`
