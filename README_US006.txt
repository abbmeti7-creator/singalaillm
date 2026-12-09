US-006 — Signal plot rendering (frontend preview)

New files only. No chat, API, global CSS, or package changes.
Run npm run lint, npm run build, then npm run dev.
Open http://localhost:3000/signal-plots (or the port shown by Next.js).

Manual checks:
- Continuous sine wave is a connected line with a t axis.
- Discrete cosine sequence uses stems and dots with an n axis.
- Negative amplitudes extend below zero; zero axes are visible.
- Empty and invalid data show readable messages.
- Resize the viewport and check the existing light/dark theme.
- Return to the existing chat and confirm it is unchanged.

SignalPlotData is a proposed local UI representation, not an agreed API DTO.
It accepts finite sample values and requires integer indices for discrete data.
The continuous display uses linear interpolation between supplied samples;
it does not evaluate arbitrary expressions or claim exact reconstruction.
A local limit of 2000 samples per chart protects rendering performance.

Next step: agree on the response DTO, then map server plot data into this
component and display it within AI messages. Backend/AI generation, real
source validation, and end-to-end testing are not implemented here.
