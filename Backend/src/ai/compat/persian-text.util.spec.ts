import {
  isChapterSummaryRequest,
  normalizePersianForSearch,
  tokenizeForSearch,
} from './persian-text.util';

describe('persian-text.util', () => {
  it('normalizes Arabic/Persian variants, digits, diacritics, and ZWNJ', () => {
    const raw =
      'فَصلِ ۴ — تبديل فوريه پيوسته و سيگنال\u200Cهاي كسينوسي ۱۲۳ و ٤٥٦';
    const normalized = normalizePersianForSearch(raw);

    expect(normalized).toBe(
      'فصل 4 — تبدیل فوریه پیوسته و سیگنال های کسینوسی 123 و 456',
    );
  });

  it('tokenizes Persian/English terms and filters stopwords', () => {
    const tokens = tokenizeForSearch(
      'تفاوت تبدیل فوریه پیوسته و گسسته در این فصل چیست؟ Fourier Transform',
    );

    expect(tokens).toContain('تفاوت');
    expect(tokens).toContain('تبدیل');
    expect(tokens).toContain('فوریه');
    expect(tokens).toContain('پیوسته');
    expect(tokens).toContain('گسسته');
    expect(tokens).toContain('fourier');
    expect(tokens).toContain('transform');
    expect(tokens).not.toContain('در');
    expect(tokens).not.toContain('و');
    expect(tokens).not.toContain('چیست');
  });

  it('detects Persian and English chapter summary requests', () => {
    expect(isChapterSummaryRequest('خلاصه‌ی فصل سوم را بگو')).toBe(true);
    expect(isChapterSummaryRequest('جمع‌بندی کل فصل فوریه بده')).toBe(true);
    expect(isChapterSummaryRequest('Please summarize this chapter')).toBe(true);
    expect(
      isChapterSummaryRequest('خاصیت جابجایی زمانی تبدیل فوریه چیست؟'),
    ).toBe(false);
  });
});
