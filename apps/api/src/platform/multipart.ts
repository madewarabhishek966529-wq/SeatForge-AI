import type { Request } from 'express';
import { LIMITS } from '@seatforge/shared-types';
import { AppError } from './errors';

export interface UploadedFile {
  fileName: string;
  buffer: Buffer;
}

/** Safe zero-dependency multipart/form-data single-file parser capped at 10 MB. */
export async function readUploadedFile(req: Request): Promise<UploadedFile> {
  const ct = req.header('content-type') || '';
  if (!ct.toLowerCase().includes('multipart/form-data')) {
    // Also support JSON fallback { fileName, content } for API clients
    if (ct.toLowerCase().includes('application/json') && req.body && typeof req.body.content === 'string') {
      const buf = Buffer.from(req.body.content, 'utf8');
      if (buf.length > LIMITS.IMPORT_MAX_BYTES) {
        throw new AppError('IMPORT_TOO_LARGE', 'File exceeds the 10 MB upload limit.');
      }
      return { fileName: String(req.body.fileName || 'candidates.csv'), buffer: buf };
    }
    throw new AppError('IMPORT_MALFORMED', 'Expected multipart/form-data upload with a file field.');
  }

  const boundaryMatch = ct.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) {
    throw new AppError('IMPORT_MALFORMED', 'Missing multipart boundary.');
  }
  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`);

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > LIMITS.IMPORT_MAX_BYTES + 128 * 1024) {
      throw new AppError('IMPORT_TOO_LARGE', 'Uploaded file exceeds the 10 MB limit.');
    }
    chunks.push(buf);
  }

  const body = Buffer.concat(chunks);
  let pos = body.indexOf(boundary);
  while (pos !== -1) {
    const start = pos + boundary.length;
    if (body[start] === 0x2d && body[start + 1] === 0x2d) break; // closing boundary
    const nextPos = body.indexOf(boundary, start);
    if (nextPos === -1) break;
    const part = body.subarray(start, nextPos);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd !== -1) {
      const headers = part.subarray(0, headerEnd).toString('utf8');
      const fnMatch = headers.match(/filename="([^"]+)"/i);
      if (fnMatch) {
        let data = part.subarray(headerEnd + 4);
        if (data.length >= 2 && data[data.length - 2] === 0x0d && data[data.length - 1] === 0x0a) {
          data = data.subarray(0, data.length - 2);
        }
        if (data.length > LIMITS.IMPORT_MAX_BYTES) {
          throw new AppError('IMPORT_TOO_LARGE', 'Uploaded file exceeds the 10 MB limit.');
        }
        return {
          fileName: fnMatch[1]!.replace(/[/\\]/g, '_').slice(0, 180),
          buffer: data,
        };
      }
    }
    pos = nextPos;
  }

  throw new AppError('IMPORT_MALFORMED', 'No file part found in multipart upload.');
}
