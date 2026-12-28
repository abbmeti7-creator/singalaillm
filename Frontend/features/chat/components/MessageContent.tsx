
import ReactMarkdown, {
  type Components,
} from "react-markdown";

import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";

interface MessageContentProps {
  content: string;
}

const markdownComponents: Components = {
  h2({ children }) {
    const title = String(children).trim();

    const isFinal =
      /^(جواب نهایی|پاسخ نهایی|نتیجه نهایی)/.test(title);

    return (
      <h2
        className={
          isFinal
            ? "my-5 border-b-2 border-[var(--accent)] pb-2 text-lg font-bold"
            : "my-5 text-xl font-bold"
        }
      >
        {children}
      </h2>
    );
  },

  h3({ children }) {
    return (
      <h3 className="my-4 text-base font-bold">
        {children}
      </h3>
    );
  },
};

export default function MessageContent({
  content,
}: MessageContentProps) {
  return (
    <div
      dir="rtl"
      className="
        math-content
        w-full
        min-w-0
        text-right
        text-[var(--app-fg)]
        text-[15px]
        leading-8
        break-words
        overflow-x-auto

        [&_h1]:my-5
        [&_h1]:text-2xl
        [&_h1]:font-bold

        [&_p]:mb-4
        [&_.katex-error]:[direction:ltr]
        [&_.katex-error]:[unicode-bidi:isolate]
        [&_.katex-error]:[overflow-wrap:anywhere]

        [&_strong]:font-bold

        [&_ul]:my-4
        [&_ul]:list-disc
        [&_ul]:pr-6

        [&_ol]:my-4
        [&_ol]:list-decimal
        [&_ol]:pr-6

        [&_li]:mb-2

        [&_table]:my-4
        [&_table]:w-full
        [&_table]:border-collapse

        [&_th]:border
        [&_th]:border-[var(--border)]
        [&_th]:bg-[var(--sidebar-bg)]
        [&_th]:p-3

        [&_td]:border
        [&_td]:border-[var(--border)]
        [&_td]:p-3

        [&_blockquote]:my-4
        [&_blockquote]:border-r-2
        [&_blockquote]:border-[var(--accent)]
        [&_blockquote]:pr-4

        [&_a]:text-[var(--accent-strong)]
        [&_a]:underline

        [&_pre]:my-4
        [&_pre]:overflow-x-auto
        [&_pre]:rounded-xl
        [&_pre]:bg-[var(--sidebar-bg)]
        [&_pre]:p-4
        [&_pre]:text-left
        [&_pre]:[direction:ltr]
      "
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [
            rehypeKatex,
            {
              trust: false,
            },
          ],
        ]}
        components={markdownComponents}
        skipHtml
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
