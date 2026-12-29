const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const STOP_WORDS = new Set([
  'و',
  'در',
  'به',
  'از',
  'که',
  'را',
  'این',
  'آن',
  'است',
  'هست',
  'شد',
  'شود',
  'می',
  'با',
  'برای',
  'یا',
  'تا',
  'بر',
  'هم',
  'های',
  'ها',
  'یک',
  'چه',
  'چگونه',
  'چیست',
  'کن',
  'بده',
  'the',
  'and',
  'for',
  'that',
  'with',
  'this',
  'from',
  'are',
  'was',
  'what',
  'how',
]);

const SUMMARY_PATTERNS: RegExp[] = [
  /خلاصه/,
  /چکیده/,
  /جمع\s*بندی/,
  /مرور\s*(کل\s*)?(فصل|مبحث|جزوه|درس)/,
  /سرفصل\s*ها/,
  /کل\s*(فصل|جزوه|کتاب)/,
  /تمام\s*(فصل|جزوه|کتاب)/,
  /\bsummar(y|ize|ise)\b/,
  /\bchapter\s+overview\b/,
];

export function normalizePersianForSearch(input: string): string {
  if (!input) {
    return '';
  }

  let normalized = input
    // Unify Arabic/Persian letter variants
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0629/g, 'ه')
    .replace(/[\u0622\u0623\u0625]/g, 'ا')
    .replace(/\u0624/g, 'و')
    // Remove diacritics / tashkil & kashida
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Replace ZWNJ & NBSP with regular space for consistent matching
    .replace(/(?:\u200C|\u200D|\u00A0)/g, ' ');

  // Normalize Persian and Arabic-Indic numerals to ASCII digits
  normalized = normalized.replace(/[۰-۹]/g, (ch) =>
    String(PERSIAN_DIGITS.indexOf(ch)),
  );
  normalized = normalized.replace(/[٠-٩]/g, (ch) =>
    String(ARABIC_DIGITS.indexOf(ch)),
  );

  return normalized.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function tokenizeForSearch(input: string): string[] {
  const normalized = normalizePersianForSearch(input);
  if (!normalized) {
    return [];
  }

  const matches = normalized.match(/[\u0600-\u06FFa-z0-9]+/g) ?? [];
  return matches.filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function isChapterSummaryRequest(query: string): boolean {
  const normalized = normalizePersianForSearch(query);
  if (!normalized) {
    return false;
  }
  return SUMMARY_PATTERNS.some((pattern) => pattern.test(normalized));
}
