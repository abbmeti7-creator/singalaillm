# Project rules

## Stack
- **Language & Runtime:** TypeScript, Node.js (v22.x)
- **Framework:** NestJS 11 (Modular Monolith)
- **Database & ORM:** PostgreSQL 16 with TypeORM 0.3 (`synchronize: false`, migrations only)
- **Queue & Cache:** Redis 7 with BullMQ (`@nestjs/bullmq`, queue `file-processing`)
- **AI Provider:** OpenAI SDK (Responses API with `file_search` + optional `code_interpreter`), abstracted behind `AiProvider` (`AI_PROVIDER=openai|mock`) with `OPENAI_MODEL` strictly from environment config
- **Storage:** `StorageService` interface with `LocalStorageService` implementation
- **API Docs & Validation:** Swagger/OpenAPI (`/api/docs`), `ValidationPipe`, Joi env validation
- **Security & Auth:** Helmet, CORS (`credentials: true`), signed `httpOnly` cookie `sid` backed by `sessions` table, `@nestjs/throttler`
- **Testing & Infra:** Jest, Supertest, Docker Compose
- **Package Manager:** `npm` (fallback from `pnpm` because `corepack pnpm` failed on local Node v22.19.0; see `specs/sprint-1-backend/deviations.md`)

## Commands
- Build: `npm run build`
- Test (unit): `npm test`
- Test (e2e): `npm run test:e2e`
- Lint: `npm run lint`
- Typecheck: `npx tsc --noEmit`
- Migrations: `npm run migration:run` / `npm run migration:revert`

## Workflow (mandatory)
1. Read your work order in `specs/sprint-1-backend/tasks.md`
2. Edit only the files listed in `Owns`
3. Do not edit `specs/sprint-1-backend/design.md`. Propose changes in `specs/sprint-1-backend/deviations.md`
4. Finish with the report format from `specs/sprint-1-backend/tasks.md`
5. Update your row's Status on the task board
6. If your task has subtasks, work only the subtask you were assigned (e.g. `T2.1`). Never mark the parent (`T2`) done yourself; the orchestrator does after all subtasks pass

## Never
- Touch files you don't own
- Add dependencies without logging a deviation
- Disable or skip failing tests
- Run `git init`, commit, or push (parent repository is at `../`, GitHub `abbmeti7-creator/singalaillm`)
- Hardcode `OPENAI_API_KEY` or `OPENAI_MODEL` (both must come strictly from environment config)
- Enable TypeORM `synchronize: true`
- Call real OpenAI endpoints in automated tests or guess page numbers in citations (`page` must stay `null` when unverified)
- Modify `spec-driven-agent-playbook-template.md`, the backlog PDF, or `.kilo/`
