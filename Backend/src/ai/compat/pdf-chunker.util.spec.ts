import { buildQuoteFromChunk, chunkPageMarkdown } from './pdf-chunker.util';

describe('pdf-chunker.util', () => {
  it('assigns deterministic page-based chunk IDs and preserves normalizedText', () => {
    const chunks = chunkPageMarkdown(
      5,
      '# تبدیل فوریه\n\nسيگنال پیوسته با انتگرال فوریه نمایش داده می‌شود.',
      'compat_1_p5.jpg',
    );

    expect(chunks).toHaveLength(1);
    expect(chunks[0].id).toBe('p5-c1');
    expect(chunks[0].page).toBe(5);
    expect(chunks[0].imageKey).toBe('compat_1_p5.jpg');
    expect(chunks[0].normalizedText).toContain('سیگنال پیوسته');
  });

  it('never splits inside a multi-line $$ display math block', () => {
    const intro = 'توضیح طولانی ابتدای صفحه. '.repeat(12).trim();
    const mathBlock = [
      '$$',
      'X(j\\omega) = \\int_{-\\infty}^{\\infty} x(t) e^{-j\\omega t}\\, dt',
      '$$',
    ].join('\n');
    const outro = 'توضیح پایانی صفحه پس از فرمول. '.repeat(12).trim();

    const chunks = chunkPageMarkdown(
      12,
      `${intro}\n\n${mathBlock}\n\n${outro}`,
      'compat_1_p12.jpg',
      { maxChars: 260, overlapChars: 40 },
    );

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    const mathChunk = chunks.find((c) => c.text.includes('X(j\\omega)'));
    expect(mathChunk).toBeDefined();
    expect(mathChunk!.text).toContain(mathBlock);
  });

  it('returns empty array for blank markdown', () => {
    expect(chunkPageMarkdown(1, '   \n\n  ', null)).toEqual([]);
  });

  it('truncates long quotes cleanly with ellipsis', () => {
    const longText = 'سیگنال و سیستم '.repeat(40);
    const quote = buildQuoteFromChunk({ text: longText }, 50);

    expect(quote.length).toBeLessThanOrEqual(50);
    expect(quote.endsWith('…')).toBe(true);
  });
});
