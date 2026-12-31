# Deviations log (append only)

| Task | What changed and why | Spec impact | Action |
|------|----------------------|-------------|--------|
| T1 (pre-flight) | `pnpm` is not installed and `corepack pnpm --version` failed with `MODULE_NOT_FOUND` on Node v22.19.0; switching package manager to `npm`. | `CLAUDE.md`, `design.md` §Decisions | User to approve `npm` fallback or install `pnpm` externally before Wave 1. |
| T1 | Host port `5433` was already allocated by another Docker container; remapped PostgreSQL container port `5432` to host port `5434` in `docker-compose.yml`, `.env`, `.env.example`, and `src/config/*`. | `design.md` §Environment Variables (`DB_PORT`) | Orchestrator/reviewer to reconcile `design.md` if needed. |
| openai_compat (Task 1) | Added `AI_PROVIDER=openai_compat` support for OpenAI-compatible proxies (GapGPT) that do not support `/v1/vector_stores`, added `OPENAI_BASE_URL` / `OPENAI_EMBEDDING_MODEL` / vision config vars, installed `pdfjs-dist` and `@napi-rs/canvas` for cross-platform PDF page rendering, widened `Citation.page` from `null` to `number | null` for verified page citations, and updated `tutor.prompt.ts` to `tutor-v2` (multi-line `$$` blocks and `signal-plot` Markdown JSON blocks). | `design.md` §Interfaces, §Environment Variables, §Decisions | Approved by team before `backend-openai-compat` branch implementation. |
