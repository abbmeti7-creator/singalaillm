# Deviations log (append only)

| Date | Task | What changed and why | Spec impact | Action |
|------|------|----------------------|-------------|--------|
| 2026-12-28 | S2-T3 (`US-006`) | Deferred server-side image `Assets` table & `GET /api/v1/assets/:id` (`S2-BE-09`) because GapGPT does not support OpenAI `code_interpreter` file outputs and frontend renders ` ```signal-plot ` JSON blocks directly; added server-side `SignalPlotValidator` instead. | `design.md` §Decisions, `requirements.md` R9 | Approved by user before Sprint 2 start; revisit if official OpenAI `code_interpreter` image rendering is enabled later. |
| 2026-12-28 | S2-T1.1 (`US-012`) | Selected `bcryptjs` (pure JS bcrypt) for password hashing to match user preference while avoiding native C++ build dependencies across macOS/Docker. | `design.md` §Decisions, `requirements.md` R2/R3 | Approved by user; add `bcryptjs` + `@types/bcryptjs` in `S2-T1.1`. |
