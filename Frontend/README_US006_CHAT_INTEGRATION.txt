US-006 — Render signal plots inside assistant chat messages

Files in this patch:
- features/plots/parse-signal-plot-blocks.ts (new)
- features/chat/components/AIMessage.tsx (replace existing file)

No existing chat API, hook, CSS, layout, PDF upload, history, or message type files are changed.

Frontend message format
-----------------------
The assistant Markdown content can contain a fenced block with the language
`signal-plot`. The frontend extracts the JSON and renders it using the existing
SignalPlot component. Text before and after the block remains in its original
position.

Example:

```signal-plot
{
  "kind": "discrete",
  "title": "نمونه دنباله گسسته",
  "samples": [
    { "x": -2, "y": 1 },
    { "x": -1, "y": 0.5 },
    { "x": 0, "y": 0 },
    { "x": 1, "y": -0.5 },
    { "x": 2, "y": 1 }
  ]
}
```

Supported fields:
- kind: "continuous" | "discrete"
- title: optional string
- samples: array of { x: finite number, y: finite number }
- For discrete plots, x values must be safe integers.
- Up to 2000 samples are accepted by SignalPlot.

Important:
This is a proposed frontend transport convention, not a confirmed Backend DTO.
Confirm the exact response format with the Product Owner and Backend team before
using it as the final server contract. The frontend safely validates parsed data
before drawing it.

Optional Mock QA trigger
------------------------
To test the integration before Backend is available, add this temporary branch
inside requestMockMessage in features/chat/services/chat.api.ts, after the
existing [test-error] branch and before the default return:

if (request.content.trim() === "[test-plot]") {
  const plotContent = [
    "نمودارهای زیر از داده‌های آزمایشی ساخته شده‌اند.",
    "```signal-plot",
    JSON.stringify({
      kind: "continuous",
      title: "موج سینوسی آزمایشی",
      samples: Array.from({ length: 81 }, (_, index) => {
        const x = -4 + index * 0.1;
        return { x, y: Math.sin(x * Math.PI) };
      }),
    }, null, 2),
    "```",
    "```signal-plot",
    JSON.stringify({
      kind: "discrete",
      title: "دنباله گسسته آزمایشی",
      samples: [
        { x: -3, y: -1 },
        { x: -2, y: -0.5 },
        { x: -1, y: 0.5 },
        { x: 0, y: 1 },
        { x: 1, y: 0.5 },
        { x: 2, y: -0.5 },
        { x: 3, y: -1 },
      ],
    }, null, 2),
    "```",
    "نمودارها صرفاً برای تست رابط کاربری هستند.",
  ].join("\n\n");

  return {
    conversationId,
    userMessageId: request.clientMessageId,
    assistantMessage: {
      id: `mock-assistant-${request.clientMessageId}`,
      role: "assistant",
      status: "completed",
      content: plotContent,
      citations: [],
    },
  };
}

Remove this QA branch before final delivery if the team does not want test triggers
in the Mock service.

Validation after applying:
1. npm run lint
2. npm run build
3. In Mock mode, send [test-plot] in chat and confirm both charts render inline.
4. Confirm text above/below charts remains visible.
5. Send an ordinary message and confirm Markdown/KaTeX and citations still work.
