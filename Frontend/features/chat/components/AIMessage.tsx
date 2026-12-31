import AnswerFeedback from "./AnswerFeedback";
import MessageContent from "./MessageContent";
import SourceReference from "./SourceReference";
import SignalPlot from "../../plots/components/SignalPlot";
import SignalExerciseForm from "../../plots/components/SignalExerciseForm";
import { getPlotExercise } from "../../plots/signal-exercise";
import { parseSignalPlotBlocks } from "../../plots/parse-signal-plot-blocks";
import type { Message } from "../types/chat.types";

interface AIMessageProps {
  message: Message;
  onResolve?: (content: string) => boolean;
  resolveDisabled?: boolean;
  conversationFileId?: string | null;
  onOpenSourcePage?: (page: number) => void;
}

export function AIMessage({
  message,
  onResolve,
  resolveDisabled,
  onOpenSourcePage,
  conversationFileId,
}: AIMessageProps) {
  const segments = parseSignalPlotBlocks(message.content);

  return (
    <article
      dir="rtl"
      className="w-full min-w-0 text-right text-[var(--app-fg)]"
      aria-label="پاسخ دستیار هوشمند"
    >
      {segments.map((segment, index) => {
        if (segment.type === "plot") {
          const exercise = getPlotExercise(segment.data);
          return (
            <div key={`plot-${index}`} className="min-w-0">
              <SignalPlot data={segment.data} />
              {exercise && onResolve && message.status !== "streaming" && (
                <SignalExerciseForm exercise={exercise} onResolve={onResolve} disabled={resolveDisabled} />
              )}
            </div>
          );
        }

        return segment.content.trim() ? (
          <MessageContent key={`markdown-${index}`} content={segment.content} />
        ) : null;
      })}

      {message.sources && message.sources.length > 0 && (
        <SourceReference
          sources={message.sources}
          onOpenPage={onOpenSourcePage}
          conversationFileId={conversationFileId}
        />
      )}
      {process.env.NEXT_PUBLIC_REQUIRE_ACCOUNT_SESSION === "true" &&
        message.status === "completed" && message.serverId && (
          <AnswerFeedback key={message.serverId} messageId={message.serverId} />
        )}
    </article>
  );
}

export default AIMessage;
