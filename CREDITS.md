# Credits & acknowledgements

The ideas behind OpenCBCT Planner come from many projects. **No source code was copied from any of them.** All code here is original and MIT-licensed.

- **DICOM standard (NEMA PS3.5 / PS3.3):** the file format and data-element encoding our parser follows.
- **3D Slicer** and its dental/CMF extensions, including **Slicer-FSP** (dnt102/Slicer-FSP): the open-source implant-planning workflow and the LPS coordinate convention for exported models.
- **Blue Sky Plan, coDiagnostiX, Osstem OneGuide**: the clinical workflow convention of arch curve → panoramic → perpendicular cross-sections, implant libraries and safety envelopes.
- **OHIF Viewer / Cornerstone3D** (MIT): proof that full DICOM viewing belongs in the browser. Their WebAssembly codec builds are bundled for compressed DICOM (below).
- **Kitware VolView**: browser-based implant planning demo.
- **DWV, Weasis, Horos, InVesalius**: open-source viewers whose strengths and limitations shaped this design (see AUDIT.md).
- **BDENTAL / ODent** (Blender add-ons): open-source guide design.

Trademarks: Osstem, TS III, SS III and related names are trademarks of Osstem Implant Co., Ltd. This project is not affiliated with or endorsed by Osstem or Dentsply Sirona. Implant dimensions in the default library are a convenience and must be checked against the manufacturer's current catalog.

## Bundled code (compressed DICOM)
These are bundled in `index.html` by `tools/vendor-codecs.mjs`. The license texts are in `vendor/licenses/`.
- **OpenJPEG** (BSD-2-Clause, Université catholique de Louvain and contributors): JPEG 2000 and HTJ2K decoding, compiled to WebAssembly by **@cornerstonejs/codec-openjpeg** 1.3.6 (MIT, Open Health Imaging Foundation).
- **CharLS** (BSD-3-Clause, Jan de Vaan and Victor Derks): JPEG-LS decoding, compiled to WebAssembly by **@cornerstonejs/codec-charls** 1.2.7 (MIT, Open Health Imaging Foundation).
- RLE and JPEG Lossless decoders are our own code (ITU-T T.81 Annex H, DICOM PS3.5 Annex G).
- Test references were produced with **GDCM** and sample files from **pydicom** (both used only for testing, not bundled).

## Validation data
- Feng L., Li Z., Gu Q., Wang Y., Yu X. *Adults' dental cone beam computed tomography images dataset for detecting and classifying missing teeth.* Scientific Data 13, 828 (2026). ScienceDB doi:10.57760/sciencedb.26465, licensed CC BY 4.0. Used to validate DICOM loading and coordinate handling (see VALIDATION.md). No images from the dataset are redistributed here, only derived measurements.
