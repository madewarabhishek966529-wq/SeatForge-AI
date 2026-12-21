# ADR-006: PDF generation library
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-031, R-032, R-033

## Context
Four PDFs must be generated server-side, match persisted data, render non-Latin names, paginate large rooms, and complete within 30 s (R-031, R-033).

## Decision
PDFKit (pure Node, no headless browser) with bundled Noto Sans and Noto Sans Devanagari font files for Latin and Indic scripts, with a fallback list extended by Role 05 if other scripts are required. Layout code is deterministic: fixed fonts, fixed metadata dates (the version's `publishedAt` for published exports), no random ids. Output checksum is stored in `export_artifacts` for published versions so repeat downloads are byte-identical.

## Consequences
No Chromium dependency, smaller images, lower memory. Complex typography is manual; Role 03 supplies layouts and Role 05 implements them. CSV exports are produced by the same service layer from the same queries (R-033).
