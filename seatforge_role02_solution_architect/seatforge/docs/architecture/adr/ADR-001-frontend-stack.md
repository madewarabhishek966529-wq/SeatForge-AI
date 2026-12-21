# ADR-001: Frontend stack
Status: Accepted | Date: 2026-12-21 | Owner: Role 02 | Related: R-043, R-044

## Context
The web app needs 16 screens, a seat-map editor with keyboard support, tabular lists with server-side paging, and typed access to the API. Accessibility target is WCAG 2.1 AA (R-043).

## Decision
React 18 + TypeScript 5 + Vite. Routing with React Router 6. Server state with TanStack Query. Forms with react-hook-form. UI primitives from Radix UI (accessible by default) styled with Tailwind CSS. Charts are not required in P0. The SPA is built to static files served by the reverse proxy. API types come only from `@seatforge/shared-types`; the SPA never hand-writes DTOs.

## Consequences
No server-side rendering. Role 07 decides component structure inside these choices. Seat map rendering uses an accessible grid (role=grid) with a text summary (R-043). Playwright covers screens end to end.
