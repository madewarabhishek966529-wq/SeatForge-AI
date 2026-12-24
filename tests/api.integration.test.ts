import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../apps/api/src/app';

interface Client {
  cookie: string;
  csrf: string;
  request: (method: string, urlPath: string, body?: unknown, extraHeaders?: Record<string, string>) => Promise<{ status: number; headers: Headers; body: any; raw: Buffer }>;
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seatforge-it-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const { app, db, close } = createApp({ dbPath, seed: true, disableRateLimit: true });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  const makeClient = (): Client => {
    const state = { cookie: '', csrf: '' };
    return {
      get cookie() { return state.cookie; },
      set cookie(v) { state.cookie = v; },
      get csrf() { return state.csrf; },
      set csrf(v) { state.csrf = v; },
      async request(method, urlPath, body, extraHeaders = {}) {
        const headers: Record<string, string> = { ...extraHeaders };
        if (state.cookie) headers['Cookie'] = state.cookie;
        if (method !== 'GET' && method !== 'HEAD' && state.csrf && !headers['X-CSRF-Token']) {
          headers['X-CSRF-Token'] = state.csrf;
        }
        let payload: BodyInit | undefined;
        if (body !== undefined) {
          headers['Content-Type'] = 'application/json';
          payload = JSON.stringify(body);
        }
        const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body: payload });
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) state.cookie = setCookie.split(';')[0]!;
        const raw = Buffer.from(await res.arrayBuffer());
        const ct = res.headers.get('content-type') || '';
        const parsed = ct.includes('application/json') ? JSON.parse(raw.toString('utf8')) : raw.toString('utf8');
        if (parsed && typeof parsed === 'object' && parsed.csrfToken) {
          state.csrf = parsed.csrfToken;
        }
        return { status: res.status, headers: res.headers, body: parsed, raw };
      },
    };
  };

  try {
    // 1. Health endpoint
    const anon = makeClient();
    const health = await anon.request('GET', '/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    assert.equal(health.body.database, 'ok');

    // 2. Auth guards
    const unauth = await anon.request('GET', '/sessions');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.body.error.code, 'AUTH_REQUIRED');

    // 3. Login for all 4 roles
    const coord = makeClient();
    const cLogin = await coord.request('POST', '/auth/login', { email: 'coordinator@seatforge.edu', password: 'CoordPass2026!' });
    assert.equal(cLogin.status, 200);
    assert.equal(cLogin.body.user.role, 'EXAM_COORDINATOR');

    const admin = makeClient();
    const aLogin = await admin.request('POST', '/auth/login', { email: 'admin@seatforge.edu', password: 'AdminPass2026!' });
    assert.equal(aLogin.status, 200);

    const invig = makeClient();
    const iLogin = await invig.request('POST', '/auth/login', { email: 'invigilator@seatforge.edu', password: 'InvigPass2026!' });
    assert.equal(iLogin.status, 200);

    const auditor = makeClient();
    const vLogin = await auditor.request('POST', '/auth/login', { email: 'auditor@seatforge.edu', password: 'AuditPass2026!' });
    assert.equal(vLogin.status, 200);

    // 4. CSRF protection on state-changing endpoint
    const noCsrf = await fetch(`${baseUrl}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: coord.cookie },
      body: JSON.stringify({ name: 'Should fail', startsAt: '2026-12-30T09:00:00Z', endsAt: '2026-12-30T12:00:00Z' }),
    });
    assert.equal(noCsrf.status, 403);
    assert.equal((await noCsrf.json()).error.code, 'CSRF_TOKEN_INVALID');

    // 5. RBAC enforcement (separation of duties)
    assert.equal((await coord.request('GET', '/users')).status, 403);
    assert.equal((await coord.request('GET', '/audit-entries')).status, 403);
    assert.equal((await admin.request('POST', '/sessions/sess-spring-2026-a/allocation-runs', {})).status, 403);
    assert.equal((await invig.request('GET', '/rooms')).status, 403);
    assert.equal((await auditor.request('GET', '/sessions/sess-spring-2026-a')).status, 404); // Not yet published

    // 6. Account lockout after 5 bad attempts
    const lockUser = await admin.request('POST', '/users', { email: 'locktest@seatforge.edu', fullName: 'Lock Test', role: 'VIEWER_AUDITOR' });
    assert.equal(lockUser.status, 201);
    for (let i = 0; i < 4; i++) {
      const fail = await anon.request('POST', '/auth/login', { email: 'locktest@seatforge.edu', password: 'wrong' });
      assert.equal(fail.status, 401);
    }
    const locked = await anon.request('POST', '/auth/login', { email: 'locktest@seatforge.edu', password: 'wrong' });
    assert.equal(locked.status, 423);
    assert.equal(locked.body.error.code, 'AUTH_ACCOUNT_LOCKED');

    // 7. Immediate session revocation on deactivate
    const tempUser = await admin.request('POST', '/users', { email: 'temp@seatforge.edu', fullName: 'Temp User', role: 'VIEWER_AUDITOR' });
    assert.equal(tempUser.status, 201);
    const tempClient = makeClient();
    const tLog = await tempClient.request('POST', '/auth/login', { email: 'temp@seatforge.edu', password: tempUser.body.temporaryPassword });
    assert.equal(tLog.status, 200);
    await admin.request('POST', `/users/${tempUser.body.user.id}/deactivate`, {});
    const afterDeact = await tempClient.request('GET', '/auth/me');
    assert.equal(afterDeact.status, 401);

    // 8. Candidate CSV import preview (with formula injection + duplicate + valid row) + error CSV + commit
    const csvContent = [
      'candidateId,fullName,subjectCode,group,accessibilityNeeds,email',
      '2026-9901,Valid Student,CS101,G1,false,valid@example.edu',
      '2026-9901,Duplicate Student,CS101,G2,false,dup@example.edu',
      '2026-9902,=HYPERLINK("http://evil"),BADSUBJ,G1,maybe,bad',
    ].join('\r\n');
    const imp = await coord.request('POST', '/sessions/sess-spring-2026-a/candidate-imports', {
      fileName: 'batch.csv',
      content: csvContent,
    });
    assert.equal(imp.status, 201);
    assert.equal(imp.body.validRows, 1);
    assert.equal(imp.body.invalidRows, 2);

    const errCsv = await coord.request('GET', `/sessions/sess-spring-2026-a/candidate-imports/${imp.body.importId}/error-report`);
    assert.equal(errCsv.status, 200);
    assert.ok(String(errCsv.body).includes('IMPORT_DUPLICATE_IN_FILE'));

    const committed = await coord.request(
      'POST',
      `/sessions/sess-spring-2026-a/candidate-imports/${imp.body.importId}/commit`,
      { mode: 'VALID_ROWS_ONLY', expectedValidRows: 1 },
      { 'Idempotency-Key': 'it-import-commit-1' }
    );
    assert.equal(committed.status, 200);
    assert.equal(committed.body.importedCount, 1);

    // Replay returns same response
    const replay = await coord.request(
      'POST',
      `/sessions/sess-spring-2026-a/candidate-imports/${imp.body.importId}/commit`,
      { mode: 'VALID_ROWS_ONLY', expectedValidRows: 1 },
      { 'Idempotency-Key': 'it-import-commit-1' }
    );
    assert.equal(replay.status, 200);
    assert.equal(replay.body.importedCount, 1);

    // 9. Run deterministic allocation & verify independent validator PASS
    const alloc = await coord.request(
      'POST',
      '/sessions/sess-spring-2026-a/allocation-runs',
      {},
      { 'Idempotency-Key': 'it-alloc-1' }
    );
    assert.equal(alloc.status, 201);
    assert.equal(alloc.body.status, 'SUCCEEDED');
    assert.equal(alloc.body.validation.result, 'PASS');
    assert.equal(alloc.body.assignedCount, 43);

    // 10. Generate conflict-aware invigilator roster
    const roster = await coord.request(
      'POST',
      '/sessions/sess-spring-2026-a/roster-runs',
      { allocationRunId: alloc.body.id },
      { 'Idempotency-Key': 'it-roster-1' }
    );
    assert.equal(roster.status, 201);
    assert.equal(roster.body.status, 'SUCCEEDED');
    assert.equal(roster.body.shortfalls.length, 0);

    // 11. Publish immutable version v1
    const pub1 = await coord.request(
      'POST',
      '/sessions/sess-spring-2026-a/versions',
      { allocationRunId: alloc.body.id, rosterRunId: roster.body.id, notes: 'Initial publication' },
      { 'Idempotency-Key': 'it-pub-1' }
    );
    assert.equal(pub1.status, 201);
    assert.equal(pub1.body.versionNumber, 1);
    assert.equal(pub1.body.status, 'ACTIVE');

    // Auditor can now see the published session
    assert.equal((await auditor.request('GET', '/sessions/sess-spring-2026-a')).status, 200);

    // 12. SQLite immutability triggers block tampering with published rows & audit log
    assert.throws(() => {
      db.prepare(`UPDATE plan_versions SET notes = 'tampered' WHERE session_id = 'sess-spring-2026-a' AND version_number = 1`).run();
    }, /immutable/i);
    assert.throws(() => {
      db.prepare(`DELETE FROM plan_versions WHERE session_id = 'sess-spring-2026-a' AND version_number = 1`).run();
    }, /cannot be deleted/i);
    assert.throws(() => {
      db.prepare(`DELETE FROM plan_version_assignments WHERE session_id = 'sess-spring-2026-a'`).run();
    }, /cannot be deleted/i);
    assert.throws(() => {
      db.prepare(`DELETE FROM audit_entries`).run();
    }, /append-only/i);

    // 13. Deterministic PDF & CSV exports (byte-identical checksums across repeated downloads)
    const pdf1 = await coord.request('GET', '/sessions/sess-spring-2026-a/versions/1/exports/SEATING_CHART?format=PDF');
    const pdf2 = await coord.request('GET', '/sessions/sess-spring-2026-a/versions/1/exports/SEATING_CHART?format=PDF');
    assert.equal(pdf1.status, 200);
    assert.ok(pdf1.raw.subarray(0, 8).toString('utf8').startsWith('%PDF-1.4'));
    assert.equal(pdf1.headers.get('x-plan-hash'), pub1.body.planHash);
    assert.equal(pdf1.headers.get('x-export-checksum'), pdf2.headers.get('x-export-checksum'), 'PDF export must be byte-identical across repeated downloads');

    for (const et of ['CANDIDATE_LIST', 'ROOM_SUMMARY', 'INVIGILATOR_ROSTER', 'ALLOCATION']) {
      const pdf = await auditor.request('GET', `/sessions/sess-spring-2026-a/versions/1/exports/${et}?format=PDF`);
      assert.equal(pdf.status, 200);
      assert.ok(pdf.raw.subarray(0, 8).toString('utf8').startsWith('%PDF-1.4'));
      const csv = await auditor.request('GET', `/sessions/sess-spring-2026-a/versions/1/exports/${et}?format=CSV`);
      assert.equal(csv.status, 200);
    }

    // Invigilator scope restriction on exports
    assert.equal((await invig.request('GET', '/sessions/sess-spring-2026-a/versions/1/exports/CANDIDATE_LIST?format=CSV')).status, 403);
    assert.equal((await invig.request('GET', '/sessions/sess-spring-2026-a/versions/1/exports/INVIGILATOR_ROSTER?format=CSV')).status, 200);

    // 14. Draft v2 lifecycle & publish v2 supersedes v1
    const lockErr = await coord.request('POST', '/sessions/sess-spring-2026-a/allocation-runs', {});
    assert.equal(lockErr.status, 409);
    assert.equal(lockErr.body.error.code, 'SESSION_PUBLISHED_LOCKED');

    const draft = await coord.request('POST', '/sessions/sess-spring-2026-a/drafts', {});
    assert.equal(draft.status, 201);
    assert.equal(draft.body.draftNumber, 2);

    const pub2 = await coord.request(
      'POST',
      '/sessions/sess-spring-2026-a/versions',
      { allocationRunId: alloc.body.id, rosterRunId: roster.body.id, notes: 'Re-published v2' },
      { 'Idempotency-Key': 'it-pub-2' }
    );
    assert.equal(pub2.status, 201);
    assert.equal(pub2.body.versionNumber, 2);

    const v1After = await coord.request('GET', '/sessions/sess-spring-2026-a/versions/1');
    assert.equal(v1After.body.status, 'SUPERSEDED');

    console.log('ALL SEATFORGE API, RBAC, SECURITY, IMMUTABILITY & EXPORT INTEGRATION TESTS PASSED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
