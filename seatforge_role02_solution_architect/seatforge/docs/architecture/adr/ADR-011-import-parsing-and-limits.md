# ADR-011: Candidate file parsing and upload limits
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-006, R-007, R-008, R-042

## Context
Uploads are the main untrusted input: CSV injection, zip bombs, macros, external links, oversize files (R-006, R-042).

## Decision
Multipart parsing with busboy limits (1 file, 10 MB). CSV: csv-parse in streaming mode, UTF-8 with optional BOM, strict header check, 20,000 data rows. XLSX: ExcelJS read-only after pre-checks on the zip container (entry count <= 100, total uncompressed size <= 100 MB, compression ratio <= 100:1, no macro/vbaProject parts); only the first sheet is read; formulas are read as cached text values, never evaluated; hyperlinks and external links ignored. All cells stored as text and exports neutralise leading `=`, `+`, `-`, `@`. The temporary upload is held as a staged import (24 h expiry) and deleted on cancel or commit. The legacy `xlsx` (SheetJS) package is not used.

## Consequences
Stricter than needed for honest files, which is intended. Limits live in `LIMITS` in shared-types so API and web agree.
