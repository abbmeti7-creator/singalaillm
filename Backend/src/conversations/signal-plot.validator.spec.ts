import {
  INVALID_SIGNAL_PLOT_NOTICE,
  SignalPlotValidator,
} from './signal-plot.validator';

describe('SignalPlotValidator', () => {
  const validator = new SignalPlotValidator();

  it('leaves plain markdown without signal-plot fences untouched', () => {
    const markdown =
      'تبدیل فوریه پیوسته:\n$$\nX(j\\omega) = \\int x(t)e^{-j\\omega t}dt\n$$';
    const res = validator.sanitizeMarkdownPlots(markdown);

    expect(res).toEqual({
      content: markdown,
      validPlotCount: 0,
      invalidPlotCount: 0,
    });
  });

  it('preserves and normalizes valid continuous plot blocks', () => {
    const markdown = [
      'نمودار پیوسته:',
      '```signal-plot',
      '{"kind":"continuous","title":"  سیگنال نمونه  ","samples":[{"x":0,"y":0},{"x":0.5,"y":1},{"x":1,"y":0}],"extraField":true}',
      '```',
    ].join('\n');

    const res = validator.sanitizeMarkdownPlots(markdown);

    expect(res.validPlotCount).toBe(1);
    expect(res.invalidPlotCount).toBe(0);
    expect(res.content).toContain(
      '{"kind":"continuous","title":"سیگنال نمونه","samples":[{"x":0,"y":0},{"x":0.5,"y":1},{"x":1,"y":0}]}',
    );
    expect(res.content).not.toContain('extraField');
  });

  it('preserves valid discrete plot blocks with integer x coordinates', () => {
    const markdown = [
      '```signal-plot',
      '{"kind":"discrete","title":"x[n]","samples":[{"x":-2,"y":0},{"x":-1,"y":1},{"x":0,"y":2},{"x":1,"y":1}]}',
      '```',
    ].join('\n');

    const res = validator.sanitizeMarkdownPlots(markdown);

    expect(res.validPlotCount).toBe(1);
    expect(res.invalidPlotCount).toBe(0);
    expect(res.content).toContain('"kind":"discrete"');
  });

  it('neutralizes discrete plot blocks containing non-integer x values', () => {
    const markdown = [
      '```signal-plot',
      '{"kind":"discrete","title":"bad discrete","samples":[{"x":0.5,"y":1},{"x":1,"y":2}]}',
      '```',
    ].join('\n');

    const res = validator.sanitizeMarkdownPlots(markdown);

    expect(res.validPlotCount).toBe(0);
    expect(res.invalidPlotCount).toBe(1);
    expect(res.content).toBe(INVALID_SIGNAL_PLOT_NOTICE);
  });

  it('neutralizes malformed JSON, unsupported kind, empty title, <2 samples, and non-numeric values', () => {
    const invalidPayloads = [
      '',
      '{not-json',
      '[]',
      '{"kind":"polar","title":"x","samples":[{"x":0,"y":1},{"x":1,"y":2}]}',
      '{"kind":"continuous","title":"   ","samples":[{"x":0,"y":1},{"x":1,"y":2}]}',
      '{"kind":"continuous","title":"too short","samples":[{"x":0,"y":1}]}',
      '{"kind":"continuous","title":"bad y","samples":[{"x":0,"y":"1"},{"x":1,"y":2}]}',
      '{"kind":"continuous","title":"null x","samples":[{"x":null,"y":1},{"x":1,"y":2}]}',
    ];

    for (const payload of invalidPayloads) {
      const md = `\`\`\`signal-plot\n${payload}\n\`\`\``;
      const res = validator.sanitizeMarkdownPlots(md);
      expect(res.validPlotCount).toBe(0);
      expect(res.invalidPlotCount).toBe(1);
      expect(res.content).toBe(INVALID_SIGNAL_PLOT_NOTICE);
    }
  });

  it('keeps valid blocks while neutralizing invalid blocks in the same reply', () => {
    const markdown = [
      'بخش اول:',
      '```signal-plot',
      '{"kind":"continuous","title":"x(t)","samples":[{"x":0,"y":0},{"x":1,"y":1}]}',
      '```',
      'بخش دوم:',
      '```signal-plot',
      '{"kind":"discrete","title":"broken","samples":[{"x":1.25,"y":0},{"x":2,"y":1}]}',
      '```',
    ].join('\n');

    const res = validator.sanitizeMarkdownPlots(markdown);

    expect(res.validPlotCount).toBe(1);
    expect(res.invalidPlotCount).toBe(1);
    expect(res.content).toContain('"title":"x(t)"');
    expect(res.content).toContain(INVALID_SIGNAL_PLOT_NOTICE);
    expect(res.content).not.toContain('"title":"broken"');
  });
});
