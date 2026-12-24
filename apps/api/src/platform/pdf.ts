import type { SeatState } from '@seatforge/shared-types';

/**
 * Deterministic zero-dependency PDF 1.4 generator.
 * Uses fixed CreationDate/ModDate (publishedAt) so repeated downloads of a
 * published version are byte-identical and yield identical SHA-256 checksums.
 */

function escPdfText(text: string): string {
  // Replace non-WinAnsi glyphs with ASCII approximations so standard fonts render cleanly
  const ascii = text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7e]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function toPdfDate(isoUtc: string): string {
  const digits = isoUtc.replace(/[^0-9]/g, '').slice(0, 14).padEnd(14, '0');
  return `D:${digits}Z`;
}

export class PdfDocument {
  private readonly pageWidth: number;
  private readonly pageHeight: number;
  private readonly pages: string[][] = [];
  private current: string[] = [];
  private y = 0;
  private readonly margin = 38;
  private readonly title: string;
  private readonly metaDate: string;
  private readonly footerLeft: string;
  private readonly watermark: string | null;

  constructor(opts: {
    title: string;
    metaDate: string;
    footerLeft: string;
    landscape?: boolean;
    watermark?: string | null;
  }) {
    this.pageWidth = opts.landscape ? 842 : 595; // A4 pt
    this.pageHeight = opts.landscape ? 595 : 842;
    this.title = opts.title;
    this.metaDate = opts.metaDate;
    this.footerLeft = opts.footerLeft;
    this.watermark = opts.watermark ?? null;
    this.addPage();
  }

  public addPage(): void {
    this.current = [];
    this.pages.push(this.current);
    this.y = this.pageHeight - this.margin;

    if (this.watermark) {
      this.current.push(
        `q 0.90 0.92 0.96 rg BT /F2 56 Tf 0.707 0.707 -0.707 0.707 ${Math.round(this.pageWidth * 0.24)} ${Math.round(this.pageHeight * 0.28)} Tm (${escPdfText(this.watermark)}) Tj ET Q`
      );
    }
  }

  private ensureSpace(height: number): void {
    if (this.y - height < this.margin + 24) {
      this.addPage();
    }
  }

  public drawText(x: number, y: number, text: string, size = 10, bold = false, rgb = '0.06 0.09 0.16'): void {
    const font = bold ? '/F2' : '/F1';
    this.current.push(`q ${rgb} rg BT ${font} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${escPdfText(text)}) Tj ET Q`);
  }

  public drawHeader(brand: string, heading: string, subtitle: string): void {
    this.drawText(this.margin, this.y - 10, brand.toUpperCase(), 8, true, '0.11 0.31 0.85');
    this.y -= 26;
    this.drawText(this.margin, this.y, heading, 16, true);
    this.y -= 15;
    this.drawText(this.margin, this.y, subtitle, 8.5, false, '0.28 0.33 0.41');
    this.y -= 10;
    this.current.push(`q 0.80 0.84 0.88 RG 0.8 w ${this.margin} ${this.y.toFixed(1)} m ${(this.pageWidth - this.margin).toFixed(1)} ${this.y.toFixed(1)} l S Q`);
    this.y -= 16;
  }

  public drawSectionTitle(text: string): void {
    this.ensureSpace(28);
    this.y -= 4;
    this.drawText(this.margin, this.y, text, 11, true, '0.06 0.09 0.16');
    this.y -= 14;
  }

  public drawParagraph(text: string, size = 9): void {
    this.ensureSpace(16);
    this.drawText(this.margin, this.y, text, size, false, '0.20 0.25 0.33');
    this.y -= size + 5;
  }

  public drawTable(headers: string[], widths: number[], rows: string[][], rowHeight = 16): void {
    const usableW = this.pageWidth - this.margin * 2;
    const sumW = widths.reduce((a, b) => a + b, 0);
    const colW = widths.map((w) => (w / sumW) * usableW);

    const drawHeaderRow = () => {
      this.ensureSpace(rowHeight + 8);
      const top = this.y;
      this.current.push(`q 0.94 0.96 0.98 rg ${this.margin} ${(top - rowHeight).toFixed(1)} ${usableW.toFixed(1)} ${rowHeight} re f Q`);
      this.current.push(`q 0.72 0.77 0.84 RG 0.5 w ${this.margin} ${(top - rowHeight).toFixed(1)} m ${(this.margin + usableW).toFixed(1)} ${(top - rowHeight).toFixed(1)} l S Q`);
      let cx = this.margin;
      for (let i = 0; i < headers.length; i++) {
        this.drawText(cx + 4, top - rowHeight + 5, headers[i]!, 7.5, true, '0.12 0.16 0.23');
        cx += colW[i]!;
      }
      this.y -= rowHeight;
    };

    drawHeaderRow();

    for (let r = 0; r < rows.length; r++) {
      if (this.y - rowHeight < this.margin + 24) {
        this.addPage();
        drawHeaderRow();
      }
      const top = this.y;
      if (r % 2 === 1) {
        this.current.push(`q 0.98 0.99 1.00 rg ${this.margin} ${(top - rowHeight).toFixed(1)} ${usableW.toFixed(1)} ${rowHeight} re f Q`);
      }
      let cx = this.margin;
      const row = rows[r]!;
      for (let i = 0; i < headers.length; i++) {
        const maxChars = Math.max(4, Math.floor((colW[i]! - 6) / 4.2));
        const val = (row[i] ?? '').slice(0, maxChars);
        this.drawText(cx + 4, top - rowHeight + 5, val, 7.5, false, '0.06 0.09 0.16');
        cx += colW[i]!;
      }
      this.current.push(`q 0.89 0.91 0.94 RG 0.35 w ${this.margin} ${(top - rowHeight).toFixed(1)} m ${(this.margin + usableW).toFixed(1)} ${(top - rowHeight).toFixed(1)} l S Q`);
      this.y -= rowHeight;
    }
    this.y -= 10;
  }

  public drawSeatGrid(opts: {
    roomName: string;
    building: string;
    rows: number;
    cols: number;
    cells: Array<{ row: number; col: number; state: SeatState; occupantId?: string | null }>;
  }): void {
    const usableW = this.pageWidth - this.margin * 2 - 24;
    const availH = this.y - this.margin - 70;
    const cellW = Math.min(54, Math.max(20, Math.floor(usableW / Math.max(1, opts.cols))));
    const cellH = Math.min(34, Math.max(18, Math.floor(availH / Math.max(1, opts.rows))));
    const totalH = cellH * opts.rows + 58;

    if (this.y - totalH < this.margin + 24) {
      this.addPage();
    }

    this.drawSectionTitle(`${opts.roomName} — ${opts.building} (${opts.rows} x ${opts.cols})`);

    // Front / Board indicator
    const gridW = cellW * opts.cols;
    const gx = this.margin + 20;
    const boardY = this.y - 12;
    this.current.push(`q 0.91 0.94 0.99 rg 0.11 0.31 0.85 RG 0.8 w ${gx} ${boardY} ${gridW} 14 re B Q`);
    this.drawText(gx + Math.max(6, gridW / 2 - 26), boardY + 4, 'FRONT / BOARD', 6.5, true, '0.11 0.25 0.69');
    this.y -= 26;

    const lookup = new Map<string, { state: SeatState; occupantId?: string | null }>();
    for (const c of opts.cells) lookup.set(`${c.row}:${c.col}`, c);

    // Column headers
    for (let c = 0; c < opts.cols; c++) {
      this.drawText(gx + c * cellW + cellW / 2 - 3, this.y, String(c + 1), 6.5, true, '0.28 0.33 0.41');
    }
    this.y -= 6;

    for (let r = 0; r < opts.rows; r++) {
      const cy = this.y - cellH;
      const rowLetter = r < 26 ? String.fromCharCode(65 + r) : `R${r + 1}`;
      this.drawText(this.margin + 4, cy + cellH / 2 - 2, rowLetter, 7, true, '0.28 0.33 0.41');

      for (let c = 0; c < opts.cols; c++) {
        const cx = gx + c * cellW;
        const info = lookup.get(`${r}:${c}`);
        const state: SeatState = info?.state ?? 'USABLE';
        const occ = info?.occupantId ?? null;
        const pad = 1.5;
        const bx = cx + pad;
        const by = cy + pad;
        const bw = cellW - pad * 2;
        const bh = cellH - pad * 2;

        if (state === 'BLOCKED') {
          this.current.push(`q 0.89 0.91 0.94 rg 0.20 0.25 0.33 RG 0.8 w ${bx} ${by} ${bw} ${bh} re B Q`);
          this.current.push(`q 0.39 0.45 0.55 RG 0.5 w ${bx} ${by} m ${bx + bw} ${by + bh} l ${bx} ${by + bh} m ${bx + bw} ${by} l S Q`);
        } else if (state === 'RESERVED') {
          this.current.push(`q 1.00 0.95 0.78 rg 0.57 0.25 0.05 RG 0.8 w [2 2] 0 d ${bx} ${by} ${bw} ${bh} re B Q`);
        } else if (occ) {
          this.current.push(`q 0.88 0.91 1.00 rg 0.22 0.19 0.64 RG 0.8 w ${bx} ${by} ${bw} ${bh} re B Q`);
        } else {
          this.current.push(`q 1 1 1 rg 0.28 0.33 0.41 RG 0.6 w ${bx} ${by} ${bw} ${bh} re B Q`);
        }

        if (state === 'ACCESSIBLE') {
          this.current.push(`q 0.06 0.46 0.43 rg ${bx + bw - 6} ${by + bh - 6} 5 5 re f Q`);
        }

        const seatLabel = `${rowLetter}${c + 1}`;
        this.drawText(bx + 2, by + bh - 7.5, seatLabel, 5.5, true, '0.12 0.16 0.23');
        if (occ) {
          const shortOcc = occ.length > 9 ? occ.slice(-7) : occ;
          this.drawText(bx + 2, by + 3, shortOcc, 5.2, false, '0.12 0.11 0.29');
        } else if (state === 'BLOCKED') {
          this.drawText(bx + 2, by + 3, 'BLK', 5, true, '0.20 0.25 0.33');
        } else if (state === 'RESERVED') {
          this.drawText(bx + 2, by + 3, 'RES', 5, true, '0.57 0.25 0.05');
        }
      }
      this.y = cy;
    }

    // Legend strip
    this.y -= 14;
    this.drawText(
      this.margin,
      this.y,
      'Legend: [White]=Usable  [Blue tint]=Assigned  [X-Hatch BLK]=Blocked  [Dashed RES]=Reserved  [Teal corner dot]=Accessible',
      7,
      false,
      '0.28 0.33 0.41'
    );
    this.y -= 16;
  }

  public toBuffer(): Buffer {
    // Append consistent footers with page numbers
    const totalPages = this.pages.length;
    for (let i = 0; i < totalPages; i++) {
      const cmds = this.pages[i]!;
      cmds.push(`q 0.80 0.84 0.88 RG 0.5 w ${this.margin} ${this.margin + 12} m ${(this.pageWidth - this.margin).toFixed(1)} ${this.margin + 12} l S Q`);
      cmds.push(`q 0.39 0.45 0.55 rg BT /F1 7.5 Tf ${this.margin} ${this.margin + 2} Td (${escPdfText(this.footerLeft)}) Tj ET Q`);
      cmds.push(`q 0.39 0.45 0.55 rg BT /F1 7.5 Tf ${(this.pageWidth - this.margin - 56).toFixed(1)} ${this.margin + 2} Td (${escPdfText(`Page ${i + 1} of ${totalPages}`)}) Tj ET Q`);
    }

    const objects: string[] = [];
    // 1: Catalog, 2: Pages, 3: Info, 4: F1 (Helvetica), 5: F2 (Helvetica-Bold)
    const pageObjNums: number[] = [];
    for (let i = 0; i < totalPages; i++) {
      pageObjNums.push(6 + i * 2);
    }

    objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
    objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${totalPages} >>`;
    const pdfDate = toPdfDate(this.metaDate);
    objects[3] = `<< /Title (${escPdfText(this.title)}) /Producer (SeatForge PDF Engine 1.0) /CreationDate (${pdfDate}) /ModDate (${pdfDate}) >>`;
    objects[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`;
    objects[5] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`;

    for (let i = 0; i < totalPages; i++) {
      const pageNum = 6 + i * 2;
      const contentNum = pageNum + 1;
      const stream = this.pages[i]!.join('\n');
      const len = Buffer.byteLength(stream, 'utf8');
      objects[pageNum] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageWidth} ${this.pageHeight}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents ${contentNum} 0 R >>`;
      objects[contentNum] = `<< /Length ${len} >>\nstream\n${stream}\nendstream`;
    }

    let out = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (let i = 1; i < objects.length; i++) {
      offsets[i] = Buffer.byteLength(out, 'utf8');
      out += `${i} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefOffset = Buffer.byteLength(out, 'utf8');
    out += `xref\n0 ${objects.length}\n`;
    out += '0000000000 65535 f \n';
    for (let i = 1; i < objects.length; i++) {
      out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    return Buffer.from(out, 'utf8');
  }
}
