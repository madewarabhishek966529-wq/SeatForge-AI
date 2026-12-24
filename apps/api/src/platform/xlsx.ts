import { inflateRawSync } from 'node:zlib';

const MAX_ZIP_ENTRIES = 60;
const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function colRefToIndex(ref: string): number {
  let idx = 0;
  for (let i = 0; i < ref.length; i++) {
    const code = ref.charCodeAt(i);
    if (code >= 65 && code <= 90) idx = idx * 26 + (code - 64);
    else if (code >= 97 && code <= 122) idx = idx * 26 + (code - 96);
    else break;
  }
  return Math.max(0, idx - 1);
}

/**
 * Minimal, zip-bomb-safe zero-dependency XLSX reader using Node zlib.
 * Reads ZIP local entries via Central Directory, extracts sharedStrings + sheet1.
 */
export function parseXlsx(buffer: Buffer): string[][] {
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== 0x04034b50) {
    throw new Error('Not a valid XLSX (ZIP) archive');
  }

  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Corrupt XLSX archive (missing EOCD)');

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error('XLSX archive exceeds maximum entry count');
  }

  const files = new Map<string, string>();
  let totalOut = 0;
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > buffer.length || buffer.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error('Corrupt XLSX central directory');
    }
    const method = buffer.readUInt16LE(ptr + 10);
    const compSize = buffer.readUInt32LE(ptr + 20);
    const uncompSize = buffer.readUInt32LE(ptr + 24);
    const nameLen = buffer.readUInt16LE(ptr + 28);
    const extraLen = buffer.readUInt16LE(ptr + 30);
    const commentLen = buffer.readUInt16LE(ptr + 32);
    const localOffset = buffer.readUInt32LE(ptr + 42);
    const name = buffer.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;

    if (name !== 'xl/sharedStrings.xml' && name !== 'xl/worksheets/sheet1.xml') continue;
    if (uncompSize > MAX_UNCOMPRESSED_BYTES || totalOut + uncompSize > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('XLSX uncompressed content exceeds safety limit');
    }

    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error('Corrupt XLSX local header');
    }
    const lNameLen = buffer.readUInt16LE(localOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compData = buffer.subarray(dataStart, dataStart + compSize);

    let raw: Buffer;
    if (method === 0) raw = compData;
    else if (method === 8) raw = inflateRawSync(compData, { maxOutputLength: MAX_UNCOMPRESSED_BYTES });
    else throw new Error(`Unsupported ZIP compression method ${method}`);

    totalOut += raw.length;
    if (totalOut > MAX_UNCOMPRESSED_BYTES) throw new Error('XLSX archive exceeds decompressed size limit');
    files.set(name, raw.toString('utf8'));
  }

  const sheetXml = files.get('xl/worksheets/sheet1.xml');
  if (!sheetXml) throw new Error('XLSX archive missing worksheet sheet1.xml');

  const sharedStrings: string[] = [];
  const ssXml = files.get('xl/sharedStrings.xml');
  if (ssXml) {
    const siMatches = ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g);
    for (const m of siMatches) {
      const parts: string[] = [];
      for (const t of m[1]!.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
        parts.push(decodeXmlEntities(t[1]!));
      }
      sharedStrings.push(parts.join(''));
    }
  }

  const rows: string[][] = [];
  for (const rm of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1] ?? '';
      const inner = cm[2] ?? '';
      const refMatch = attrs.match(/\br="([A-Za-z]+\d+)"/);
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const colIdx = refMatch ? colRefToIndex(refMatch[1]!) : row.length;
      const cellType = typeMatch ? typeMatch[1] : '';

      let val = '';
      if (cellType === 'inlineStr') {
        const t = inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        val = t ? decodeXmlEntities(t[1]!) : '';
      } else {
        const v = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const rawVal = v ? decodeXmlEntities(v[1]!) : '';
        if (cellType === 's') val = sharedStrings[Number(rawVal)] ?? '';
        else if (cellType === 'b') val = rawVal === '1' ? 'true' : 'false';
        else val = rawVal;
      }

      while (row.length < colIdx) row.push('');
      row[colIdx] = val;
    }
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }

  return rows;
}
