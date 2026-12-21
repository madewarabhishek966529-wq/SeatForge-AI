# SeatForge - Data Flow and Trust Boundaries
Version 1.0 | Input for Role 09 (threat model). This is not a threat model or a security sign-off.

## 1. Data flow diagram
```mermaid
flowchart LR
  subgraph TB1[Untrusted: user devices]
    U[Browser SPA]
    F[Candidate file CSV/XLSX]
  end
  subgraph TB2[DMZ]
    P[Reverse proxy TLS]
  end
  subgraph TB3[Application zone]
    A[API]
    PARSE[Upload parser]
    PDF[PDF generator]
    W[Worker]
    ENG[Engine worker thread]
  end
  subgraph TB4[Data zone]
    D[(PostgreSQL)]
    BK[(Backups)]
  end
  U -->|1 HTTPS requests, cookie, CSRF| P
  F -->|2 multipart upload| P
  P -->|3 HTTP internal| A
  A -->|4 untrusted bytes| PARSE
  PARSE -->|5 staged rows| A
  A -->|6 SQL| D
  W -->|7 SQL job claim| D
  W -->|8 snapshot in, result out| ENG
  A -->|9 version data| PDF
  PDF -->|10 PDF bytes| A
  D -->|11 dump| BK
  A -->|12 PDF/CSV/JSON| P
  P -->|13 HTTPS| U
```

## 2. Trust boundaries
| ID | Boundary | Crossing data | Controls designed in |
|---|---|---|---|
| TB-1 | Internet/user device -> proxy | credentials, session cookie, CSRF token, uploads, API calls | TLS, HSTS, SameSite cookie, CSRF header, Origin check, request size limit, rate limiting |
| TB-2 | Proxy -> API | forwarded requests, `X-Forwarded-*` | trusted proxy list only; API not exposed publicly |
| TB-3 | API -> upload parser | arbitrary file bytes | size/entry/ratio limits, no formula evaluation, parser runs with memory cap and timeout (ADR-011) |
| TB-4 | API/worker -> PostgreSQL | all state | parameterised SQL, least-privilege roles, immutability triggers, append-only audit |
| TB-5 | Worker -> engine thread | snapshot and result | engine has no IO; time and heap caps; output validated before persistence |
| TB-6 | API -> PDF generator | persisted text including candidate names | fixed fonts, text only, no HTML rendering, no remote fetches |
| TB-7 | Backups | full data copy | encryption at rest, restricted access, restore drill |
| TB-8 | CI/supply chain | dependencies, images | pinned versions, lockfiles, audit, secret scan, signed tags (Role 10) |

## 3. Data classification
| Data | Class | Notes |
|---|---|---|
| Candidate id, name, subject, seat | Personal (confidential) | Minimised for invigilators (own room only) |
| Candidate email, group, accessibility flag | Personal; accessibility flag is sensitive | Excluded from snapshots, exports omit email; flag only visible to Administrator and Coordinator |
| User email, role, password hash | Personal / secret | Argon2id; never logged; temporary password shown once |
| Session ids, CSRF tokens | Secret | Stored hashed (session) / derived from session |
| Plans, versions, hashes | Internal; published plans visible to Viewer | Integrity-protected |
| Audit log | Internal, integrity critical | Append-only |

## 4. Assets and actors
Assets: candidate PII, seating plans (integrity and availability around exam day), credentials, audit trail. Actors: external attacker, malicious or careless insider by role, compromised invigilator account, malicious uploaded file, curious Viewer.

## 5. STRIDE seeds for Role 09
| Threat | Entry point | Design response / question for Role 09 |
|---|---|---|
| Spoofing: credential stuffing | login | lockout, identical errors, rate limit; confirm thresholds |
| Spoofing: stolen cookie | any | HttpOnly, Secure, short idle, server revocation; confirm absolute lifetime 12 h |
| Tampering: edit published plan | DB or API | privileges + triggers + integrity job; test with direct SQL |
| Tampering: CSRF | non-GET | token + Origin; test all mutating operations |
| Tampering: malicious file | upload | ADR-011; fuzz XLSX and CSV |
| Repudiation | any mutation | audit in same transaction, requestId |
| Information disclosure: IDOR | `{userId}`, `{sessionId}`, `{roomId}` | scope guards (RBAC_MATRIX.md); test every own/pub rule |
| Information disclosure: verbose errors | any | envelope only, no stack traces |
| Information disclosure: CSV injection | exports | neutralisation; test leading `= + - @` and tab/CR variants |
| Denial of service: huge upload, expensive run | upload, allocation | limits, lease, time/heap caps, rate limit |
| Denial of service: lease starvation | publish/allocate | lease expiry 5 min with heartbeat |
| Elevation of privilege: role change | updateUser | Administrator only, audit, last-admin rule; session refresh |
| Elevation: must-change-password bypass | all | gate before routing; test |
| Supply chain | CI | TB-8 controls |
Open points for Role 09: Argon2id parameters, temporary-password handoff model (ADR-005), CSP details, whether `accessibilityNeeds` needs field-level protection beyond role scoping.
