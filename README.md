# OpenCBCT Planner

A free, open-source DICOM viewer and dental implant planner. It's **one file** (`index.html`) that runs in any modern browser and works offline. Your scans never leave the computer.

> **Not a medical device.** It's a planning and education aid. Verify every plan against the scan, and in cleared software, before surgery or surgical-guide fabrication.

**Use it online:** https://mariam-hedgie.github.io/opencbct-planner/
The page is blocked from all network connections (`connect-src 'none'`), so scans you open there stay on your computer.
**Or offline:** download [`index.html`](https://raw.githubusercontent.com/mariam-hedgie/opencbct-planner/main/index.html) (right-click → Save As) and double-click it. No install needed.

## Use it
1. Open the site above, or double-click your downloaded `index.html`. Chrome or Edge is recommended; Safari works too.
2. **Open folder…** and pick the CBCT export folder. You can also drag in the folder, the files, or a ZIP.
3. **Draw arch**: click 5–8 points along the middle of the jaw on the *axial* view, from one side to the other. Press Enter when done.
4. **Trace nerve**: click along the canal on the *panoramic* and *cross-section* views.
5. **Place implant**: click where the implant's platform should go (the cross-section view is best). Drag the cyan (head) or pink (apex) handles to angle it, or use the tilt and depth buttons. Pick the Osstem system, diameter and length.
6. Watch the badges: **OK**, **CHECK** (closer than the safety margin to the nerve, or less than 3 mm to the next implant) or **CONFLICT**.
7. **Export**:
   - Report/PDF (print → Save as PDF)
   - `.json`, the full plan, which can be loaded back in
   - `.csv`
   - `.stl` of the implants and nerves in DICOM patient coordinates (LPS mm), which line up with the scan in 3D Slicer or Blender
   - PNG images

The plan autosaves in the browser for each scan.

### If the scan won't open
Some scanners export *compressed* DICOM (JPEG 2000 / JPEG lossless). This version reads uncompressed and deflated DICOM. Re-export as "uncompressed" or "DICOM 3.0 standard". Support for compressed files is planned for v2.

## Develop / test
```bash
node tools/make-test-dicom.mjs test-dicom/explicit            # synthetic DICOM series (no patient data)
node tools/make-test-dicom.mjs test-dicom/implicit implicit
node tools/test-parser.mjs test-dicom/explicit                # parser + volume test against known geometry
```
The built-in **demo jaw** button builds a synthetic mandible with a nerve canal and two edentulous gaps.

## Validation
Tested on 37 real dental CBCT scans from 3 scanner brands (KaVo, NewTom, Meyer): 37/37 loaded, and coordinates agree with expert 3D Slicer annotations at 58/58 sites. See [VALIDATION.md](VALIDATION.md) for the method, results and limitations.

## Roadmap
See `AUDIT.md`:
- v2: Tauri desktop installers, GitHub Pages site, compressed-DICOM codecs, 3D view, intraoral-scan STL import
- v3: guide sleeves, AI-assisted nerve and arch detection

License: MIT · Credits: `CREDITS.md`
