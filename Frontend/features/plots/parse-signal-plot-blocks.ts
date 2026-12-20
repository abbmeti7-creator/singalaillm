export type MessageSegment =
  | { type: "markdown"; content: string }
  | { type: "plot"; data: unknown };

const SIGNAL_PLOT_BLOCK = /```signal-plot[ \t]*\r?\n([\s\S]*?)```/gi;
const MAX_PLOT_BLOCK_LENGTH = 100_000;

/**
 * Extracts frontend signal-plot payloads from assistant Markdown.
 * The block payload must be JSON and is validated by SignalPlot before rendering.
 */
export function parseSignalPlotBlocks(content: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  const expression = new RegExp(
    SIGNAL_PLOT_BLOCK.source,
    SIGNAL_PLOT_BLOCK.flags,
  );
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = expression.exec(content)) !== null) {
    const blockStart = match.index;
    const blockEnd = expression.lastIndex;
    const markdownBefore = content.slice(lastIndex, blockStart);

    if (markdownBefore.trim()) {
      segments.push({ type: "markdown", content: markdownBefore });
    }

    let data: unknown = null;
    const rawPayload = match[1];

    if (rawPayload.length <= MAX_PLOT_BLOCK_LENGTH) {
      try {
        data = JSON.parse(rawPayload) as unknown;
      } catch {
        data = null;
      }
    }

    segments.push({ type: "plot", data });
    lastIndex = blockEnd;
  }

  const markdownAfter = content.slice(lastIndex);
  if (markdownAfter.trim()) {
    segments.push({ type: "markdown", content: markdownAfter });
  }

  if (segments.length === 0 && content.trim()) {
    return [{ type: "markdown", content }];
  }

  return segments;
}
