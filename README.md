# Signal AI

Persian, RTL frontend for the Signals and Systems tutor. Built with Next.js, React, TypeScript, Tailwind CSS, Markdown and KaTeX.

## Run locally

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Use the existing lockfile rather than updating dependencies during setup.

```sh
npm run lint
npm run build
```

## Frontend structure

- `app/`: layout, page, theme and shared styles.
- `features/chat/components/`: chat, source references and PDF upload interface.
- `features/chat/hooks/`: chat lifecycle, retry and PDF status management.
- `features/chat/services/`: chat API adapter, local chat mock, PDF service adapter and session storage.
- `features/chat/types/`: chat and file data types.
- `lib/abortable-delay.ts`: shared cancellable delay for local simulation and polling.

## Current limitations

The default modes are frontend demos. PDF selection checks the filename, nonempty content and PDF signature; in mock mode it does not upload or index the document. Chat responses are fixed samples, not answers produced from the PDF. Citations are not fabricated. History is kept in browser session storage, not a backend database.

The PDF and chat services have optional API adapters for the proposed NestJS endpoints. Keep both modes set to `mock` until the Backend team confirms and implements the contracts. The maximum PDF size must also be agreed by the team. See `README_FE02.txt` for PDF scenarios, `README_FE03.txt` for chat API integration, `README_FE05.txt` for history behavior, and `README_US008.txt` for cited-page PDF viewing and its remaining backend dependency.

Keep `.env` files, API keys, generated Next.js output and local IDE files out of version control.
