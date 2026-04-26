# Review Checklist

## Architecture (3 checks)

1. **Bounded context isolation** — No cross-context direct calls. Contexts communicate through explicit interfaces.
2. **LiveView is thin** — All business logic in Phoenix contexts, not in LiveViews or controllers.
3. **React renders only** — LiveView owns state, React receives props and sends events via LiveReact.

## Security (3 checks)

4. **No secrets in code** — Environment variables or secret manager for all credentials.
5. **Input validation** — Ecto changesets (backend), TypeScript types + sanitization (frontend).
6. **Location isolation** — All queries filter by `location_id` from session. No cross-location data leaks.

## Backend (3 checks)

7. **Railway-oriented error handling** — `{:ok, _}` / `{:error, _}` on all context functions. No bare raises.
8. **Additive-only migrations** — No column/table removal. New columns have defaults or allow null.
9. **Type specifications** — `@spec` on all public functions.

## Frontend (3 checks)

10. **Strict TypeScript** — No `any` types. Proper interface/type definitions.
11. **Accessibility** — Semantic HTML, ARIA labels, keyboard navigation.
12. **i18n readiness** — All user-facing strings through translation system.

## Quality (3 checks)

13. **Test coverage** — New code has tests. Critical paths have comprehensive coverage.
14. **Conventional commits** — `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:` prefix.
15. **Decision records** — Significant decisions captured in `.decisions/` (ADR/PDR/SDR).
