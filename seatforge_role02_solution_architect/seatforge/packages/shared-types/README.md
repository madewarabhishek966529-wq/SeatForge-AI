# @seatforge/shared-types
DTOs, enums, error codes, operation table and RBAC helpers for the SeatForge API. Owned by Role 02 (Solution Architect).

- `src/enums.ts`, `src/dto.ts`: generated from `docs/architecture/openapi.yaml` schemas.
- `src/errors.ts`: every ErrorCode with its HTTP status.
- `src/operations.ts`: every operationId with method, path, module and role access (`isAllowed`, `permissionsFor`).
- `src/constants.ts`: header names and limits shared by API and web.

Consumers (Roles 05 and 07) import from `@seatforge/shared-types`; they must not edit these files. To change the contract send a change request to Role 02, who bumps the version and regenerates with `python3 docs/architecture/tools/build.py`.

Build: `npm install && npm run build`.
