# Credits & acknowledgements

**OpenCBCT Planner was created by Mariam Husain** (https://github.com/mariam-hedgie), © 2026, MIT License.

The ideas behind OpenCBCT Planner come from many projects. **No source code was copied from any of them.** All code here is original and MIT-licensed.

- **DICOM standard (NEMA PS3.5 / PS3.3):** the file format and data-element encoding our parser follows.
- **3D Slicer** and its dental/CMF extensions, including **Slicer-FSP** (dnt102/Slicer-FSP): the open-source implant-planning workflow and the LPS coordinate convention for exported models.
- **Blue Sky Plan, coDiagnostiX, Osstem OneGuide**: the clinical workflow convention of arch curve → panoramic → perpendicular cross-sections, implant libraries and safety envelopes.
- **OHIF Viewer / Cornerstone3D** (MIT): proof that full DICOM viewing belongs in the browser. Their WebAssembly codec builds are bundled for compressed DICOM (below).
- **Kitware VolView**: browser-based implant planning demo.
- **DWV, Weasis, Horos, InVesalius**: open-source viewers whose strengths and limitations shaped this design (see AUDIT.md).
- **BDENTAL / ODent** (Blender add-ons): open-source guide design.

Trademarks: Osstem, TS III, SS III and related names are trademarks of Osstem Implant Co., Ltd. This project is not affiliated with or endorsed by Osstem or Dentsply Sirona. Hiossen is a trademark of Hiossen Inc. Implant sizes in the default library come from the public catalogs below and must be checked against the catalog the clinic orders from; extra-short lengths and apex diameters are not published, so the taper is modeled from the published body taper.

## Implant catalogs (sizes)
- Osstem Europe Product Catalog 2025-26 v1.1: https://osstem.eu/wp-content/uploads/2025/08/2025-08-01_Product-Catalog_Europe-2025-26_v1.1_Web.pdf
- Hiossen Catalog 2026 v2.0: https://hiossen.com/wp-content/uploads/2026/07/Hiossen-Catalog-2026_PC26HPCLTR2.0.pdf

## Algorithms
- 3D surface: naive surface nets (Gibson 1998). Alignment: Horn's closed-form quaternion method (1987) and iterative closest point (Besl & McKay 1992). Triangle picking: Möller–Trumbore. Minimal paths: Dijkstra (1959). Chamfer distance transforms (Borgefors 1986). Guide: exact Euclidean distance transform (Felzenszwalb & Huttenlocher 2012), closest point on a triangle (Ericson, *Real-Time Collision Detection*, 2005), marching tetrahedra (Doi & Koide 1991). All implemented from the papers.

## Bundled code (compressed DICOM)
These are bundled in `index.html` by `tools/vendor-codecs.mjs`. The license texts are in `vendor/licenses/`.
- **OpenJPEG** (BSD-2-Clause, Université catholique de Louvain and contributors): JPEG 2000 and HTJ2K decoding, compiled to WebAssembly by **@cornerstonejs/codec-openjpeg** 1.3.6 (MIT, Open Health Imaging Foundation).
- **CharLS** (BSD-3-Clause, Jan de Vaan and Victor Derks): JPEG-LS decoding, compiled to WebAssembly by **@cornerstonejs/codec-charls** 1.2.7 (MIT, Open Health Imaging Foundation).
- RLE and JPEG Lossless decoders are our own code (ITU-T T.81 Annex H, DICOM PS3.5 Annex G).
- Test references were produced with **GDCM** and sample files from **pydicom** (both used only for testing, not bundled).

## Validation data
- Li G., Lu Y., Wu G., Wang L., Ma R. *PMCanalSeg: a dataset for automatic segmentation of the pterygopalatine and mandibular canals from 3D CBCT images.* Harvard Dataverse, doi:10.7910/DVN/RTIGTP, CC0 1.0. Used to train the nerve-canal model (13 scans) and to test it (31 other scans); only the model's 193 weights and summary measurements are in this repository, no images or labels.
- Feng L., Li Z., Gu Q., Wang Y., Yu X. *Adults' dental cone beam computed tomography images dataset for detecting and classifying missing teeth.* Scientific Data 13, 828 (2026). ScienceDB doi:10.57760/sciencedb.26465, licensed CC BY 4.0. Used to validate DICOM loading and coordinate handling (see VALIDATION.md). One case (M01) is redistributed, modified, as the demo scan `demo/sample-scan-M01.js` under CC BY 4.0: all DICOM header data removed (only the voxel geometry is kept), cropped from 480×480 to 448×384 pixels per slice, downsampled 2× in every direction by averaging (0.27 × 0.27 × 0.25 mm → 0.53 × 0.53 × 0.50 mm voxels), clipped to −1000…3000 and rounded to 8-unit steps, by `tools/make-demo-scan.mjs`. The sample plan drawn on it is ours, not the dataset's.
