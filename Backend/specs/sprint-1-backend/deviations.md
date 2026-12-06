# Deviations log (append only)

| Date | Task | What changed and why | Spec impact | Action |
|------|------|----------------------|-------------|--------|
| 2026-12-04 | T1 (pre-flight) | `pnpm` is not installed and `corepack pnpm --version` failed with `MODULE_NOT_FOUND` on Node v22.19.0; switching package manager to `npm`. | `CLAUDE.md`, `design.md` §Decisions | User to approve `npm` fallback or install `pnpm` externally before Wave 1. |
| 2026-12-05 | T1 | Host port `5433` was already allocated by another Docker container; remapped PostgreSQL container port `5432` to host port `5434` in `docker-compose.yml`, `.env`, `.env.example`, and `src/config/*`. | `design.md` §Environment Variables (`DB_PORT`) | Orchestrator/reviewer to reconcile `design.md` if needed. |
