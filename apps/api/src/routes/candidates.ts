import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  LIMITS,
  type Candidate,
  type CandidateAllocationStatus,
  type ImportRowError,
  type ImportRowPreview,
  type ImportRuleCode,
} from '@seatforge/shared-types';
import type { Db } from '../db/database';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { parseCsv, toCsv } from '../platform/csv';
import { AppError, asyncHandler, nowIsoUtc, param, parsePage } from '../platform/errors';
import { checkIdempotencyReplay, storeIdempotencyResponse } from '../platform/idempotency';
import { readUploadedFile } from '../platform/multipart';
import { isValidEmail, sanitizeText } from '../platform/security';
import { parseXlsx } from '../platform/xlsx';
import { assertSessionMutable } from './sessions';

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseBoolFlag(raw: string): boolean | null {
  const v = raw.trim().toLowerCase();
  if (!v || v === '0' || v === 'false' || v === 'no' || v === 'n') return false;
  if (v === '1' || v === 'true' || v === 'yes' || v === 'y') return true;
  return null;
}

function getAllocationStatusMap(db: Db, sessionId: string): Map<string, CandidateAllocationStatus> {
  const s = db
    .prepare('SELECT active_version_number, allocation_input_revision FROM exam_sessions WHERE id = ?')
    .get(sessionId) as { active_version_number: number | null; allocation_input_revision: number } | undefined;
  const map = new Map<string, CandidateAllocationStatus>();
  if (!s) return map;

  if (s.active_version_number !== null) {
    const pub = db
      .prepare('SELECT candidate_id FROM plan_version_assignments WHERE session_id = ? AND version_number = ?')
      .all(sessionId, s.active_version_number) as Array<{ candidate_id: string }>;
    for (const r of pub) map.set(r.candidate_id, 'SEATED_PUBLISHED');
  }

  const lastRun = db
    .prepare(`SELECT id, status, input_revision FROM allocation_runs WHERE session_id = ? ORDER BY queued_at DESC LIMIT 1`)
    .get(sessionId) as { id: string; status: string; input_revision: number } | undefined;
  if (lastRun && lastRun.status === 'SUCCEEDED') {
    const stale = lastRun.input_revision !== s.allocation_input_revision;
    const assigned = db
      .prepare('SELECT candidate_id FROM allocation_assignments WHERE run_id = ?')
      .all(lastRun.id) as Array<{ candidate_id: string }>;
    for (const r of assigned) {
      if (!map.has(r.candidate_id)) {
        map.set(r.candidate_id, stale ? 'STALE_PREVIEW' : 'SEATED_PREVIEW');
      }
    }
  }
  return map;
}

function mapCandidate(r: any, statusMap: Map<string, CandidateAllocationStatus>): Candidate {
  return {
    id: r.id,
    candidateId: r.candidate_id,
    fullName: r.full_name,
    subjectId: r.subject_id,
    subjectCode: r.subject_code,
    group: r.group_code ?? null,
    accessibilityNeeds: r.accessibility_needs === 1,
    email: r.email ?? null,
    allocationStatus: statusMap.get(r.candidate_id) ?? 'NOT_ALLOCATED',
    version: r.version,
  };
}

export function createCandidatesRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  // Upload & stage CSV/XLSX import preview
  router.post(
    '/sessions/:sessionId/candidate-imports',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler(async (req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const file = await readUploadedFile(req);
      const lowerName = file.fileName.toLowerCase();
      const isXlsx = lowerName.endsWith('.xlsx') || (file.buffer.length > 4 && file.buffer.readUInt32LE(0) === 0x04034b50);
      const fileType = isXlsx ? 'XLSX' : 'CSV';

      let matrix: string[][];
      try {
        matrix = isXlsx ? parseXlsx(file.buffer) : parseCsv(file.buffer.toString('utf8'));
      } catch (err) {
        throw new AppError(
          'IMPORT_MALFORMED',
          err instanceof Error ? err.message : 'Unable to parse uploaded file.'
        );
      }

      if (matrix.length < 2) {
        throw new AppError('IMPORT_EMPTY', 'The uploaded file is empty or contains only a header row.');
      }
      if (matrix.length - 1 > LIMITS.IMPORT_MAX_ROWS) {
        throw new AppError('IMPORT_TOO_LARGE', `File exceeds the maximum of ${LIMITS.IMPORT_MAX_ROWS} rows.`);
      }

      const headers = matrix[0]!.map(normalizeHeader);
      const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));
      const idxId = findCol(['candidateid', 'rollno', 'rollnumber', 'regid', 'registrationid', 'id']);
      const idxName = findCol(['fullname', 'name', 'candidatename', 'studentname']);
      const idxSubj = findCol(['subjectcode', 'subject', 'coursecode', 'course']);
      const idxGroup = findCol(['group', 'groupcode', 'batch', 'section', 'cohort']);
      const idxAcc = findCol(['accessibilityneeds', 'accessible', 'needsaccessibleseat', 'accessibility', 'accommodations']);
      const idxEmail = findCol(['email', 'emailaddress']);

      if (idxId === -1 || idxName === -1 || idxSubj === -1) {
        throw new AppError(
          'IMPORT_MALFORMED',
          'Missing required columns. Expected headers: candidateId, fullName, subjectCode (optional: group, accessibilityNeeds, email).'
        );
      }

      const subjects = db.prepare('SELECT id, code FROM subjects WHERE session_id = ?').all(s.id) as Array<{
        id: string;
        code: string;
      }>;
      const subjectByCode = new Map(subjects.map((sub) => [sub.code.toUpperCase(), sub.id]));

      const existingIds = new Set(
        (db.prepare('SELECT candidate_id FROM candidates WHERE session_id = ?').all(s.id) as Array<{ candidate_id: string }>).map(
          (r) => r.candidate_id.toUpperCase()
        )
      );
      const seenInFile = new Set<string>();

      const previewRows: ImportRowPreview[] = [];
      const allErrors: ImportRowError[] = [];
      const errorCounts = new Map<ImportRuleCode, number>();
      const validPayload: Array<{
        candidateId: string;
        fullName: string;
        subjectId: string;
        group: string | null;
        accessibilityNeeds: boolean;
        email: string | null;
      }> = [];

      const recordErr = (rowNumber: number, column: string | null, code: ImportRuleCode, message: string, list: ImportRowError[]) => {
        const e: ImportRowError = { rowNumber, column, code, message };
        list.push(e);
        allErrors.push(e);
        errorCounts.set(code, (errorCounts.get(code) ?? 0) + 1);
      };

      for (let i = 1; i < matrix.length; i++) {
        const row = matrix[i]!;
        const rowNumber = i + 1;
        const rowErrors: ImportRowError[] = [];

        const candidateId = (row[idxId] ?? '').trim();
        const fullName = (row[idxName] ?? '').trim();
        const subjectCode = (row[idxSubj] ?? '').trim().toUpperCase();
        const group = idxGroup >= 0 ? (row[idxGroup] ?? '').trim() || null : null;
        const accRaw = idxAcc >= 0 ? (row[idxAcc] ?? '').trim() : '';
        const email = idxEmail >= 0 ? (row[idxEmail] ?? '').trim().toLowerCase() || null : null;

        if (!candidateId) recordErr(rowNumber, 'candidateId', 'MISSING_REQUIRED', 'Candidate ID is required.', rowErrors);
        else if (candidateId.length > 64) recordErr(rowNumber, 'candidateId', 'VALUE_TOO_LONG', 'Candidate ID exceeds 64 chars.', rowErrors);
        else if (seenInFile.has(candidateId.toUpperCase())) {
          recordErr(rowNumber, 'candidateId', 'IMPORT_DUPLICATE_IN_FILE', `Duplicate candidate ID "${candidateId}" inside file.`, rowErrors);
        } else if (existingIds.has(candidateId.toUpperCase())) {
          recordErr(rowNumber, 'candidateId', 'IMPORT_DUPLICATE_EXISTING', `Candidate ID "${candidateId}" already exists in this session.`, rowErrors);
        }

        if (!fullName) recordErr(rowNumber, 'fullName', 'MISSING_REQUIRED', 'Full name is required.', rowErrors);
        else if (fullName.length > 160) recordErr(rowNumber, 'fullName', 'VALUE_TOO_LONG', 'Full name exceeds 160 chars.', rowErrors);

        const subjectId = subjectByCode.get(subjectCode);
        if (!subjectCode) recordErr(rowNumber, 'subjectCode', 'MISSING_REQUIRED', 'Subject code is required.', rowErrors);
        else if (!subjectId) recordErr(rowNumber, 'subjectCode', 'UNKNOWN_SUBJECT_CODE', `Subject "${subjectCode}" does not exist in this session.`, rowErrors);

        const accFlag = parseBoolFlag(accRaw);
        if (accFlag === null) recordErr(rowNumber, 'accessibilityNeeds', 'INVALID_FLAG', `Invalid boolean value "${accRaw}". Use true/false or yes/no.`, rowErrors);

        if (email && !isValidEmail(email)) recordErr(rowNumber, 'email', 'INVALID_FORMAT', `Invalid email format "${email}".`, rowErrors);

        if (candidateId) seenInFile.add(candidateId.toUpperCase());

        const valid = rowErrors.length === 0;
        if (valid && subjectId) {
          validPayload.push({
            candidateId,
            fullName,
            subjectId,
            group,
            accessibilityNeeds: Boolean(accFlag),
            email,
          });
        }

        if (previewRows.length < LIMITS.IMPORT_PREVIEW_ROWS) {
          previewRows.push({
            rowNumber,
            candidateId: candidateId || null,
            fullName: fullName || null,
            subjectCode: subjectCode || null,
            group,
            accessibilityNeeds: accFlag,
            email,
            valid,
            errors: rowErrors,
          });
        }
      }

      const importId = randomUUID();
      const now = nowIsoUtc();
      const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const errorSummary = [...errorCounts.entries()].map(([code, count]) => ({ code, count }));
      const totalRows = matrix.length - 1;

      db.prepare(
        `INSERT INTO candidate_imports (
           id, session_id, file_name, file_type, status, total_rows, valid_rows, invalid_rows,
           preview_json, valid_payload_json, errors_json, error_summary_json, created_by, created_at, expires_at
         ) VALUES (?, ?, ?, ?, 'PREVIEW_READY', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        importId,
        s.id,
        file.fileName,
        fileType,
        totalRows,
        validPayload.length,
        totalRows - validPayload.length,
        JSON.stringify(previewRows),
        JSON.stringify(validPayload),
        JSON.stringify(allErrors),
        JSON.stringify(errorSummary),
        req.user!.id,
        now,
        expiresAt
      );

      res.status(201).json({
        importId,
        sessionId: s.id,
        fileName: file.fileName,
        fileType,
        status: 'PREVIEW_READY',
        totalRows,
        validRows: validPayload.length,
        invalidRows: totalRows - validPayload.length,
        previewRows,
        errorSummary,
        createdAt: now,
        expiresAt,
      });
    })
  );

  router.get(
    '/sessions/:sessionId/candidate-imports/:importId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const r = db
        .prepare('SELECT * FROM candidate_imports WHERE id = ? AND session_id = ?')
        .get(req.params.importId, req.params.sessionId) as any;
      if (!r) throw new AppError('NOT_FOUND', 'Candidate import not found.');
      res.json({
        importId: r.id,
        sessionId: r.session_id,
        fileName: r.file_name,
        fileType: r.file_type,
        status: r.status,
        totalRows: r.total_rows,
        validRows: r.valid_rows,
        invalidRows: r.invalid_rows,
        previewRows: JSON.parse(r.preview_json),
        errorSummary: JSON.parse(r.error_summary_json),
        createdAt: r.created_at,
        expiresAt: r.expires_at,
      });
    })
  );

  router.get(
    '/sessions/:sessionId/candidate-imports/:importId/errors',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const r = db
        .prepare('SELECT errors_json FROM candidate_imports WHERE id = ? AND session_id = ?')
        .get(req.params.importId, req.params.sessionId) as { errors_json: string } | undefined;
      if (!r) throw new AppError('NOT_FOUND', 'Candidate import not found.');
      const all = JSON.parse(r.errors_json) as ImportRowError[];
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      res.json({ items: all.slice(offset, offset + pageSize), page, pageSize, total: all.length });
    })
  );

  router.get(
    '/sessions/:sessionId/candidate-imports/:importId/error-report',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const r = db
        .prepare('SELECT errors_json, file_name FROM candidate_imports WHERE id = ? AND session_id = ?')
        .get(req.params.importId, req.params.sessionId) as { errors_json: string; file_name: string } | undefined;
      if (!r) throw new AppError('NOT_FOUND', 'Candidate import not found.');
      const all = JSON.parse(r.errors_json) as ImportRowError[];
      const csv = toCsv(
        ['Row', 'Column', 'Code', 'Message'],
        all.map((e) => [e.rowNumber, e.column ?? '', e.code, e.message])
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="import-errors.csv"');
      res.send(csv);
    })
  );

  router.post(
    '/sessions/:sessionId/candidate-imports/:importId/commit',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const replay = checkIdempotencyReplay(db, req, res, req.user!.id);
      if (replay.replayed) return;

      const s = assertSessionMutable(db, param(req.params.sessionId));
      const imp = db
        .prepare('SELECT * FROM candidate_imports WHERE id = ? AND session_id = ?')
        .get(req.params.importId, s.id) as any;
      if (!imp) throw new AppError('NOT_FOUND', 'Candidate import not found.');
      if (imp.status !== 'PREVIEW_READY' || imp.valid_rows <= 0) {
        throw new AppError('IMPORT_NOT_COMMITTABLE', 'This import cannot be committed (no valid rows or already processed).');
      }

      const validPayload = JSON.parse(imp.valid_payload_json) as Array<{
        candidateId: string;
        fullName: string;
        subjectId: string;
        group: string | null;
        accessibilityNeeds: boolean;
        email: string | null;
      }>;
      const now = nowIsoUtc();
      let inserted = 0;

      const tx = db.transaction(() => {
        const ins = db.prepare(
          `INSERT OR IGNORE INTO candidates (id, session_id, candidate_id, full_name, subject_id, group_code, accessibility_needs, email, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        );
        for (const c of validPayload) {
          const info = ins.run(
            randomUUID(),
            s.id,
            c.candidateId,
            c.fullName,
            c.subjectId,
            c.group,
            c.accessibilityNeeds ? 1 : 0,
            c.email,
            now,
            now
          );
          if (info.changes > 0) inserted++;
        }
        db.prepare(`UPDATE candidate_imports SET status = 'COMMITTED' WHERE id = ?`).run(imp.id);
        db.prepare(
          `UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`
        ).run(now, s.id);
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'candidate_import.commit',
          entityType: 'candidate_import',
          entityId: imp.id,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { importedCount: inserted, skippedCount: imp.total_rows - inserted },
        });
      });
      tx();

      const body = {
        importId: imp.id,
        status: 'COMMITTED',
        importedCount: inserted,
        skippedCount: imp.total_rows - inserted,
      };
      storeIdempotencyResponse(db, req, req.user!.id, replay.key, replay.requestHash, 200, body);
      res.json(body);
    })
  );

  router.delete(
    '/sessions/:sessionId/candidate-imports/:importId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      db.prepare(`UPDATE candidate_imports SET status = 'CANCELLED' WHERE id = ? AND session_id = ?`).run(
        req.params.importId,
        req.params.sessionId
      );
      res.status(204).end();
    })
  );

  // Candidate CRUD
  router.get(
    '/sessions/:sessionId/candidates',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = db.prepare('SELECT id FROM exam_sessions WHERE id = ?').get(req.params.sessionId);
      if (!s) throw new AppError('NOT_FOUND', 'Exam session not found.');
      const { page, pageSize, offset } = parsePage(req.query as Record<string, unknown>);
      const search = sanitizeText(req.query.search, 100).toLowerCase();
      const subjectCode = sanitizeText(req.query.subjectCode, 32).toUpperCase();
      const group = sanitizeText(req.query.group, 40);
      const accessible = req.query.accessible;

      const where: string[] = ['c.session_id = ?'];
      const params: unknown[] = [req.params.sessionId];
      if (search) {
        where.push('(LOWER(c.candidate_id) LIKE ? OR LOWER(c.full_name) LIKE ? OR LOWER(COALESCE(c.group_code, \'\')) LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      if (subjectCode) {
        where.push('sub.code = ?');
        params.push(subjectCode);
      }
      if (group) {
        where.push('c.group_code = ?');
        params.push(group);
      }
      if (accessible === 'true' || accessible === '1') {
        where.push('c.accessibility_needs = 1');
      }

      const whereSql = where.join(' AND ');
      const total = (
        db
          .prepare(`SELECT COUNT(*) as c FROM candidates c JOIN subjects sub ON sub.id = c.subject_id WHERE ${whereSql}`)
          .get(...params) as { c: number }
      ).c;
      const rows = db
        .prepare(
          `SELECT c.*, sub.code as subject_code
           FROM candidates c JOIN subjects sub ON sub.id = c.subject_id
           WHERE ${whereSql}
           ORDER BY c.candidate_id ASC
           LIMIT ? OFFSET ?`
        )
        .all(...params, pageSize, offset);

      const statusMap = getAllocationStatusMap(db, param(req.params.sessionId));
      res.json({ items: rows.map((r) => mapCandidate(r, statusMap)), page, pageSize, total });
    })
  );

  router.post(
    '/sessions/:sessionId/candidates',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const candidateId = sanitizeText(req.body?.candidateId, 64);
      const fullName = sanitizeText(req.body?.fullName, 160);
      const subjectId = sanitizeText(req.body?.subjectId, 64);
      const group = sanitizeText(req.body?.group, 40) || null;
      const accessibilityNeeds = Boolean(req.body?.accessibilityNeeds);
      const email = sanitizeText(req.body?.email, 254).toLowerCase() || null;

      if (!candidateId || !fullName || !subjectId) {
        throw new AppError('VALIDATION_FAILED', 'candidateId, fullName, and subjectId are required.');
      }
      if (email && !isValidEmail(email)) {
        throw new AppError('VALIDATION_FAILED', 'Invalid email address.');
      }
      const subj = db.prepare('SELECT id, code FROM subjects WHERE id = ? AND session_id = ?').get(subjectId, s.id) as any;
      if (!subj) throw new AppError('VALIDATION_FAILED', 'Subject does not belong to this session.');
      const dup = db.prepare('SELECT id FROM candidates WHERE session_id = ? AND candidate_id = ?').get(s.id, candidateId);
      if (dup) throw new AppError('CANDIDATE_ID_EXISTS', `Candidate "${candidateId}" already exists in this session.`);

      const id = randomUUID();
      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO candidates (id, session_id, candidate_id, full_name, subject_id, group_code, accessibility_needs, email, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        ).run(id, s.id, candidateId, fullName, subjectId, group, accessibilityNeeds ? 1 : 0, email, now, now);
        db.prepare(`UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`).run(
          now,
          s.id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'candidate.create',
          entityType: 'candidate',
          entityId: id,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
          after: { candidateId, subjectCode: subj.code, group, accessibilityNeeds },
        });
      });
      tx();

      const row = db
        .prepare('SELECT c.*, sub.code as subject_code FROM candidates c JOIN subjects sub ON sub.id = c.subject_id WHERE c.id = ?')
        .get(id);
      res.status(201).json(mapCandidate(row, getAllocationStatusMap(db, s.id)));
    })
  );

  router.patch(
    '/sessions/:sessionId/candidates/:candidateId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const existing = db
        .prepare('SELECT * FROM candidates WHERE id = ? AND session_id = ?')
        .get(req.params.candidateId, s.id) as any;
      if (!existing) throw new AppError('NOT_FOUND', 'Candidate not found.');

      const fullName = req.body?.fullName !== undefined ? sanitizeText(req.body.fullName, 160) : existing.full_name;
      const subjectId = req.body?.subjectId !== undefined ? sanitizeText(req.body.subjectId, 64) : existing.subject_id;
      const group = req.body?.group !== undefined ? sanitizeText(req.body.group, 40) || null : existing.group_code;
      const acc = req.body?.accessibilityNeeds !== undefined ? (req.body.accessibilityNeeds ? 1 : 0) : existing.accessibility_needs;
      const email = req.body?.email !== undefined ? sanitizeText(req.body.email, 254).toLowerCase() || null : existing.email;

      if (!fullName) throw new AppError('VALIDATION_FAILED', 'Full name cannot be empty.');
      const now = nowIsoUtc();
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE candidates SET full_name = ?, subject_id = ?, group_code = ?, accessibility_needs = ?, email = ?, version = version + 1, updated_at = ?
           WHERE id = ?`
        ).run(fullName, subjectId, group, acc, email, now, existing.id);
        db.prepare(`UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`).run(
          now,
          s.id
        );
        writeAudit(db, {
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.role,
          action: 'candidate.update',
          entityType: 'candidate',
          entityId: existing.id,
          sessionId: s.id,
          requestId: String(res.locals.requestId ?? ''),
        });
      });
      tx();

      const row = db
        .prepare('SELECT c.*, sub.code as subject_code FROM candidates c JOIN subjects sub ON sub.id = c.subject_id WHERE c.id = ?')
        .get(existing.id);
      res.json(mapCandidate(row, getAllocationStatusMap(db, s.id)));
    })
  );

  router.delete(
    '/sessions/:sessionId/candidates/:candidateId',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const s = assertSessionMutable(db, param(req.params.sessionId));
      const info = db.prepare('DELETE FROM candidates WHERE id = ? AND session_id = ?').run(req.params.candidateId, s.id);
      if (info.changes === 0) throw new AppError('NOT_FOUND', 'Candidate not found.');
      const now = nowIsoUtc();
      db.prepare(`UPDATE exam_sessions SET allocation_input_revision = allocation_input_revision + 1, updated_at = ? WHERE id = ?`).run(
        now,
        s.id
      );
      writeAudit(db, {
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'candidate.delete',
        entityType: 'candidate',
        entityId: param(req.params.candidateId),
        sessionId: s.id,
        requestId: String(res.locals.requestId ?? ''),
      });
      res.status(204).end();
    })
  );

  return router;
}
