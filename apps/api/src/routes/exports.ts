import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { HEADERS, type ExportFormat, type ExportType, type SeatState } from '@seatforge/shared-types';
import type { Db } from '../db/database';
import type { createAuthMiddleware } from '../middleware/auth';
import { writeAudit } from '../platform/audit';
import { toCsv } from '../platform/csv';
import { AppError, asyncHandler, nowIsoUtc, param } from '../platform/errors';
import { PdfDocument } from '../platform/pdf';
import { sha256 } from '../platform/security';

const VALID_TYPES = new Set<string>(['SEATING_CHART', 'CANDIDATE_LIST', 'ROOM_SUMMARY', 'INVIGILATOR_ROSTER', 'ALLOCATION']);

function seatLabel(row: number, col: number): string {
  const letter = row < 26 ? String.fromCharCode(65 + row) : `R${row + 1}`;
  return `${letter}${col + 1}`;
}

export function createExportsRouter(db: Db, auth: ReturnType<typeof createAuthMiddleware>) {
  const router = Router();

  router.get(
    '/sessions/:sessionId/versions/:versionNumber/exports/:exportType',
    auth.authenticate,
    auth.requireRoles('ADMINISTRATOR', 'EXAM_COORDINATOR', 'VIEWER_AUDITOR', 'INVIGILATOR'),
    asyncHandler((req, res) => {
      const { sessionId } = req.params;
      const versionNumber = Number(req.params.versionNumber);
      const exportType = String(req.params.exportType).toUpperCase() as ExportType;
      const format = String(req.query.format || 'PDF').toUpperCase() as ExportFormat;

      if (!VALID_TYPES.has(exportType)) {
        throw new AppError('EXPORT_FORMAT_UNSUPPORTED', `Unknown export type: ${exportType}`);
      }
      if (format !== 'PDF' && format !== 'CSV') {
        throw new AppError('EXPORT_FORMAT_UNSUPPORTED', 'Format must be PDF or CSV.');
      }

      if (req.user!.role === 'INVIGILATOR' && exportType !== 'INVIGILATOR_ROSTER') {
        throw new AppError('FORBIDDEN', 'Invigilators can only export their own invigilator duty roster.');
      }

      const session = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(sessionId) as any;
      const version = db
        .prepare('SELECT * FROM plan_versions WHERE session_id = ? AND version_number = ?')
        .get(sessionId, versionNumber) as any;
      if (!session || !version) throw new AppError('NOT_FOUND', 'Published plan version not found.');

      const assignments = db
        .prepare('SELECT * FROM plan_version_assignments WHERE session_id = ? AND version_number = ? ORDER BY room_name ASC, row_index ASC, col_index ASC')
        .all(sessionId, versionNumber) as any[];
      const rooms = db
        .prepare('SELECT * FROM plan_version_rooms WHERE session_id = ? AND version_number = ? ORDER BY room_name ASC')
        .all(sessionId, versionNumber) as any[];
      let duties = db
        .prepare('SELECT * FROM plan_version_duties WHERE session_id = ? AND version_number = ? ORDER BY room_name ASC, invigilator_name ASC')
        .all(sessionId, versionNumber) as any[];

      if (req.user!.role === 'INVIGILATOR') {
        duties = duties.filter((d) => d.invigilator_id === req.user!.id);
      }

      let payload: Buffer;
      let contentType: string;
      const ext = format.toLowerCase();
      const fileName = `seatforge-${session.exam_date}-v${versionNumber}-${exportType.toLowerCase()}.${ext}`;

      if (format === 'CSV') {
        let csv = '';
        if (exportType === 'CANDIDATE_LIST' || exportType === 'ALLOCATION' || exportType === 'SEATING_CHART') {
          csv = toCsv(
            ['Candidate ID', 'Full Name', 'Subject', 'Group', 'Room', 'Seat', 'Accessible Seat'],
            assignments.map((a) => [
              a.candidate_id,
              a.candidate_name,
              a.subject_code,
              a.group_code ?? '',
              a.room_name,
              seatLabel(a.row_index, a.col_index),
              a.accessible_seat === 1 ? 'Yes' : 'No',
            ])
          );
        } else if (exportType === 'ROOM_SUMMARY') {
          csv = toCsv(
            ['Room', 'Building', 'Dimensions', 'Total Seats', 'Assigned'],
            rooms.map((r) => [
              r.room_name,
              r.building,
              `${r.rows_count}x${r.cols_count}`,
              r.rows_count * r.cols_count,
              assignments.filter((a) => a.room_id === r.room_id).length,
            ])
          );
        } else {
          csv = toCsv(
            ['Invigilator', 'Room', 'Building', 'Start (UTC)', 'End (UTC)', 'Manual Override'],
            duties.map((d) => [d.invigilator_name, d.room_name, d.building, d.starts_at, d.ends_at, d.manual === 1 ? 'Yes' : 'No'])
          );
        }
        payload = Buffer.from(csv, 'utf8');
        contentType = 'text/csv; charset=utf-8';
      } else {
        const pdf = new PdfDocument({
          title: `SeatForge — ${session.name} (v${versionNumber}) — ${exportType}`,
          metaDate: version.published_at,
          footerLeft: `SeatForge v${versionNumber}  |  Plan Hash: ${version.plan_hash.slice(0, 16)}...  |  Engine ${version.engine_version}`,
          landscape: exportType === 'SEATING_CHART',
          watermark: null,
        });

        pdf.drawHeader(
          'SeatForge · Rack It Up 2026',
          `${session.name} — ${exportType.replace(/_/g, ' ')}`,
          `Published Version v${versionNumber}  ·  ${session.exam_date}  ·  Plan Hash ${version.plan_hash.slice(0, 16)}...  ·  Published ${version.published_at}`
        );

        if (exportType === 'SEATING_CHART') {
          for (const r of rooms) {
            const overrides = JSON.parse(r.seats_json) as Array<{ row: number; column: number; state: SeatState }>;
            const ovMap = new Map(overrides.map((o) => [`${o.row}:${o.column}`, o.state]));
            const roomAssigns = assignments.filter((a) => a.room_id === r.room_id);
            const occMap = new Map(roomAssigns.map((a) => [`${a.row_index}:${a.col_index}`, a.candidate_id]));
            const cells = [];
            for (let row = 0; row < r.rows_count; row++) {
              for (let col = 0; col < r.cols_count; col++) {
                cells.push({
                  row,
                  col,
                  state: ovMap.get(`${row}:${col}`) ?? ('USABLE' as SeatState),
                  occupantId: occMap.get(`${row}:${col}`) ?? null,
                });
              }
            }
            pdf.drawSeatGrid({
              roomName: r.room_name,
              building: r.building,
              rows: r.rows_count,
              cols: r.cols_count,
              cells,
            });
          }
        } else if (exportType === 'CANDIDATE_LIST') {
          pdf.drawSectionTitle(`Candidate Seating List (${assignments.length} candidates)`);
          pdf.drawTable(
            ['Candidate ID', 'Full Name', 'Subject', 'Group', 'Room', 'Seat', 'Acc.'],
            [18, 28, 12, 10, 16, 8, 8],
            assignments.map((a) => [
              a.candidate_id,
              a.candidate_name,
              a.subject_code,
              a.group_code ?? '-',
              a.room_name,
              seatLabel(a.row_index, a.col_index),
              a.accessible_seat === 1 ? 'Yes' : 'No',
            ])
          );
        } else if (exportType === 'ROOM_SUMMARY') {
          pdf.drawSectionTitle(`Room Utilization Summary (${rooms.length} active rooms)`);
          pdf.drawTable(
            ['Room', 'Building', 'Grid', 'Capacity', 'Assigned', 'Util. %', 'Invigilators'],
            [18, 18, 10, 11, 11, 10, 22],
            rooms.map((r) => {
              const cap = r.rows_count * r.cols_count;
              const cnt = assignments.filter((a) => a.room_id === r.room_id).length;
              const invNames = duties.filter((d) => d.room_id === r.room_id).map((d) => d.invigilator_name).join(', ') || 'None';
              return [r.room_name, r.building, `${r.rows_count}x${r.cols_count}`, String(cap), String(cnt), `${Math.round((cnt / Math.max(1, cap)) * 100)}%`, invNames];
            })
          );
        } else if (exportType === 'INVIGILATOR_ROSTER') {
          pdf.drawSectionTitle(`Invigilator Duty Roster (${duties.length} duty assignment(s))`);
          pdf.drawTable(
            ['Invigilator', 'Room', 'Building', 'Start (UTC)', 'End (UTC)', 'Type'],
            [24, 16, 16, 18, 18, 8],
            duties.map((d) => [d.invigilator_name, d.room_name, d.building, d.starts_at, d.ends_at, d.manual === 1 ? 'Manual' : 'Auto'])
          );
        } else {
          // ALLOCATION full report
          const scores = JSON.parse(version.scores_json);
          pdf.drawSectionTitle('Deterministic Allocation & Verification Report');
          pdf.drawParagraph(`Engine Version: ${version.engine_version}   |   Validator Result: ${version.validator_result}`);
          pdf.drawParagraph(`Input Snapshot Hash: ${version.snapshot_hash}`);
          pdf.drawParagraph(`Allocation Output Hash: ${version.allocation_output_hash}`);
          pdf.drawParagraph(`Published Plan Hash: ${version.plan_hash}`);
          pdf.drawParagraph(`Total Score: ${scores.total ?? 0}/1000   |   Spread Group: ${scores.spreadGroup ?? 0}   |   Balance Occupancy: ${scores.balanceOccupancy ?? 0}   |   Accessible Pref: ${scores.accessiblePreference ?? 0}`);
          pdf.drawSectionTitle(`Assignments (${assignments.length})`);
          pdf.drawTable(
            ['Candidate ID', 'Name', 'Subject', 'Room', 'Seat'],
            [20, 32, 16, 20, 12],
            assignments.map((a) => [a.candidate_id, a.candidate_name, a.subject_code, a.room_name, seatLabel(a.row_index, a.col_index)])
          );
        }

        payload = pdf.toBuffer();
        contentType = 'application/pdf';
      }

      const checksum = sha256(payload);
      db.prepare(
        `INSERT INTO export_artifacts (id, session_id, version_number, run_id, export_type, format, checksum, plan_hash, generated_by, generated_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`
      ).run(randomUUID(), sessionId, versionNumber, exportType, format, checksum, version.plan_hash, req.user!.id, nowIsoUtc());

      writeAudit(db, {
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.role,
        action: 'export.download',
        entityType: 'export',
        entityId: fileName,
        sessionId: param(sessionId),
        requestId: String(res.locals.requestId ?? ''),
        after: { exportType, format, versionNumber, checksum },
      });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(HEADERS.PLAN_HASH, version.plan_hash);
      res.setHeader(HEADERS.EXPORT_CHECKSUM, checksum);
      res.send(payload);
    })
  );

  // Draft preview export (Coordinator only, watermarked DRAFT)
  router.get(
    '/sessions/:sessionId/allocation-runs/:runId/exports/:exportType',
    auth.authenticate,
    auth.requireRoles('EXAM_COORDINATOR'),
    asyncHandler((req, res) => {
      const { sessionId, runId } = req.params;
      const exportType = String(req.params.exportType).toUpperCase() as ExportType;
      const format = String(req.query.format || 'PDF').toUpperCase() as ExportFormat;
      if (!VALID_TYPES.has(exportType) || (format !== 'PDF' && format !== 'CSV')) {
        throw new AppError('EXPORT_FORMAT_UNSUPPORTED', 'Invalid export type or format.');
      }
      const session = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(sessionId) as any;
      const run = db.prepare('SELECT * FROM allocation_runs WHERE id = ? AND session_id = ?').get(runId, sessionId) as any;
      if (!session || !run) throw new AppError('NOT_FOUND', 'Allocation run not found.');

      const assignments = db
        .prepare('SELECT * FROM allocation_assignments WHERE run_id = ? ORDER BY candidate_id ASC')
        .all(run.id) as any[];

      let payload: Buffer;
      let contentType: string;
      if (format === 'CSV') {
        const csv = toCsv(
          ['DRAFT - Candidate ID', 'Full Name', 'Subject', 'Room', 'Seat'],
          assignments.map((a) => [a.candidate_id, a.candidate_name, a.subject_code, a.room_name, seatLabel(a.row_index, a.col_index)])
        );
        payload = Buffer.from(csv, 'utf8');
        contentType = 'text/csv; charset=utf-8';
      } else {
        const pdf = new PdfDocument({
          title: `SeatForge DRAFT — ${session.name}`,
          metaDate: run.finished_at ?? run.queued_at,
          footerLeft: `DRAFT PREVIEW  |  Not Published  |  Run ${run.id.slice(0, 8)}`,
          watermark: 'DRAFT',
        });
        pdf.drawHeader('SeatForge · DRAFT PREVIEW', `${session.name} — ${exportType.replace(/_/g, ' ')}`, `Unpublished draft run ${run.id} · Engine ${run.engine_version}`);
        pdf.drawTable(
          ['Candidate ID', 'Full Name', 'Subject', 'Room', 'Seat'],
          [20, 30, 14, 24, 12],
          assignments.map((a) => [a.candidate_id, a.candidate_name, a.subject_code, a.room_name, seatLabel(a.row_index, a.col_index)])
        );
        payload = pdf.toBuffer();
        contentType = 'application/pdf';
      }

      const checksum = sha256(payload);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="seatforge-draft-${exportType.toLowerCase()}.${format.toLowerCase()}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(HEADERS.EXPORT_CHECKSUM, checksum);
      res.send(payload);
    })
  );

  return router;
}
