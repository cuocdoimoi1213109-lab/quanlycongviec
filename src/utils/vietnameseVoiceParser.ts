import { EVENT_COLORS, GlossaryEntry, PriorityLevel } from '../types';
import { addDays, getMondayIndex, pad2, toDateKey } from './dateUtils';
import { resolveUpcomingLunarToSolar } from './vietnameseLunar';

/** Apply user's Personal Glossary replacements (case-insensitive) */
export function applyPersonalGlossary(text: string, glossary: GlossaryEntry[] = []): string {
  let out = text;
  for (const item of glossary) {
    const w = item.wrong.trim();
    const c = item.correct.trim();
    if (!w || !c) continue;
    const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), c);
  }
  return out;
}

const VI_ONES: Record<string, number> = {
  không: 0,
  linh: 0,
  lẻ: 0,
  một: 1,
  mốt: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  tư: 4,
  năm: 5,
  lăm: 5,
  nhăm: 5,
  sáu: 6,
  bảy: 7,
  bẩy: 7,
  tám: 8,
  chín: 9,
};

function parseVietnameseNumberWords(phrase: string): number | null {
  const tokens = phrase.toLowerCase().trim().split(/\s+/);
  if (tokens.length === 0) return null;

  // "mười" -> 10, "mười một" -> 11, "mười lăm" -> 15
  if (tokens[0] === 'mười') {
    if (tokens.length === 1) return 10;
    if (tokens.length === 2 && tokens[1] in VI_ONES) {
      return 10 + VI_ONES[tokens[1]];
    }
    return null;
  }

  // "hai mươi" -> 20, "hai mươi lăm" -> 25, "hai lăm" -> 25, "ba mươi" -> 30, "năm mươi chín" -> 59
  if (tokens[0] in VI_ONES && VI_ONES[tokens[0]] >= 2 && VI_ONES[tokens[0]] <= 5) {
    const tens = VI_ONES[tokens[0]] * 10;
    if (tokens.length === 2 && tokens[1] === 'mươi') return tens;
    if (tokens.length === 3 && tokens[1] === 'mươi' && tokens[2] in VI_ONES) {
      return tens + VI_ONES[tokens[2]];
    }
    if (tokens.length === 2 && tokens[1] in VI_ONES && tokens[1] !== 'một') {
      return tens + VI_ONES[tokens[1]];
    }
  }

  // Single digit word (0..9)
  if (tokens.length === 1 && tokens[0] in VI_ONES) {
    return VI_ONES[tokens[0]];
  }
  return null;
}

const VI_NUM_WORD_PATTERN =
  '(?:(?:hai|ba|bốn|năm)\\s+mươi(?:\\s+(?:mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín))?|mười(?:\\s+(?:một|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín))?|(?:hai|ba|bốn|năm)\\s+(?:mốt|lăm)|không|một|hai|ba|bốn|năm|sáu|bảy|bẩy|tám|chín)';

/**
 * Step 1 + Step 2 pre-normalization before regex extraction:
 * - Personal glossary
 * - Fuzzy mishearing corrections for Vietnamese Speech Recognition
 * - Vietnamese spoken numbers (1..59) in date/time/reminder contexts -> digits
 */
export function normalizeVietnameseVoiceText(
  input: string,
  glossary: GlossaryEntry[] = []
): string {
  let text = ` ${applyPersonalGlossary(input, glossary)} `;

  // Fuzzy mishearing corrections (Unicode-safe boundaries, never ASCII \b)
  text = text
    .replace(/(\s)thứ\s+(?:tự|từ)(?=\s|[.,!?]|$)/gi, '$1thứ tư')
    .replace(/(\s)ngài\s+mai(?=\s|[.,!?]|$)/gi, '$1ngày mai')
    .replace(/(\s)cả\s+ngài(?=\s|[.,!?]|$)/gi, '$1cả ngày')
    .replace(/(\s)(giờ)\s+(?:rười|dưỡi|lưỡi)(?=\s|[.,!?]|$)/gi, '$1$2 rưỡi')
    .replace(/(\s)(\d{1,2})\s+(?:rười|dưỡi|lưỡi)(?=\s|[.,!?]|$)/gi, '$1$2 rưỡi')
    .replace(/(\s)(\d{1,2})\s+(?:dơ|giơ)(?=\s|[.,!?]|$)/gi, '$1$2 giờ')
    .replace(/(\s)(giờ)\s+kem\s+(\d{1,2})(?=\s|[.,!?]|$)/gi, '$1$2 kém $3')
    .replace(/(\s)cẩn\s+cấp(?=\s|[.,!?]|$)/gi, '$1khẩn cấp')
    .replace(/(\s)rất\s+gặp(?=\s|[.,!?]|$)/gi, '$1rất gấp')
    .replace(/(\s)quan\s+trọng\s+và\s+gặp(?=\s|[.,!?]|$)/gi, '$1quan trọng và gấp')
    .replace(/(\s)đề\s+sau(?=\s|[.,!?]|$)/gi, '$1để sau');

  // Convert Vietnamese number words in time/date/minute contexts:
  // 1) "<num> giờ" / "<num> rưỡi" / "<num> phút" / "<num> tiếng"
  text = text.replace(
    new RegExp(`(\\s)(${VI_NUM_WORD_PATTERN})\\s+(giờ|rưỡi|phút|tiếng)(?=\\s|[.,!?]|$)`, 'gi'),
    (full, sp: string, numPhrase: string, unit: string) => {
      const n = parseVietnameseNumberWords(numPhrase);
      return n !== null ? `${sp}${n} ${unit}` : full;
    }
  );

  // 2) "giờ <num>" or "giờ kém <num>" (minutes after giờ)
  text = text.replace(
    new RegExp(`(\\s)(giờ(?:\\s+kém)?)\\s+(${VI_NUM_WORD_PATTERN})(?=\\s|[.,!?]|$)`, 'gi'),
    (full, sp: string, prefix: string, numPhrase: string) => {
      const n = parseVietnameseNumberWords(numPhrase);
      return n !== null ? `${sp}${prefix} ${n}` : full;
    }
  );

  // 3) "ngày <num>" / "mùng <num>" / "tháng <num>"
  text = text.replace(
    new RegExp(`(\\s)(ngày|mùng|mồng|tháng|thg)\\s+(${VI_NUM_WORD_PATTERN})(?=\\s|[.,!?]|$)`, 'gi'),
    (full, sp: string, prefix: string, numPhrase: string) => {
      // Preserve "ngày mốt" (the day after tomorrow!)
      if (prefix.toLowerCase() === 'ngày' && numPhrase.toLowerCase().trim() === 'mốt') {
        return full;
      }
      const n = parseVietnameseNumberWords(numPhrase);
      return n !== null ? `${sp}${prefix} ${n}` : full;
    }
  );

  return text.trim();
}

/** Pick the best transcript alternative from SpeechRecognition alternatives (maxAlternatives=3) */
export function pickBestVietnameseAlternative(alternatives: string[]): string {
  if (alternatives.length <= 1) return alternatives[0] || '';
  const score = (s: string) => {
    let pts = 0;
    if (/(?:giờ|rưỡi|kém|hôm nay|ngày mai|thứ\s*[2-7]|chủ nhật|tháng|âm lịch|rằm|phút)/i.test(s)) pts += 3;
    if (/(?:gấp|quan trọng|khẩn cấp|để sau|nhắc)/i.test(s)) pts += 2;
    if (/\d/.test(s)) pts += 1;
    return pts;
  };
  let best = alternatives[0];
  let bestScore = score(best);
  for (let i = 1; i < alternatives.length; i++) {
    const sc = score(alternatives[i]);
    if (sc > bestScore) {
      best = alternatives[i];
      bestScore = sc;
    }
  }
  return best;
}

export interface ParsedVoiceResult {
  rawText: string;
  kind: 'task' | 'event';
  title: string;
  priority: PriorityLevel;
  color: string;
  startDate: string; // YYYY-MM-DD or ''
  endDate: string; // YYYY-MM-DD or ''
  isAllDay: boolean;
  startTime: string; // HH:mm or ''
  endTime: string; // HH:mm or ''
  reminderMinutesBefore: number | null;
  hasExplicitDate: boolean;
  hasExplicitTime: boolean;
  hasExplicitPriority: boolean;
}

interface PeriodHint {
  period: 'sang' | 'trua' | 'chieu' | 'toi' | null;
}

function applyVietnamesePeriod(hour: number, period: PeriodHint['period']): number {
  if (hour > 23) return hour % 24;
  if (!period) return hour;
  if (period === 'sang') {
    if (hour === 12) return 0;
    return hour;
  }
  if (period === 'trua') {
    if (hour >= 1 && hour <= 5) return hour + 12;
    return hour;
  }
  if (period === 'chieu' || period === 'toi') {
    if (hour >= 1 && hour <= 11) return hour + 12;
    return hour;
  }
  return hour;
}

function normalizePeriodWord(word?: string): PeriodHint['period'] {
  if (!word) return null;
  const w = word.toLowerCase().trim();
  if (w === 'sáng') return 'sang';
  if (w === 'trưa') return 'trua';
  if (w === 'chiều') return 'chieu';
  if (w === 'tối' || w === 'đêm' || w === 'khuya') return 'toi';
  return null;
}

function formatHHmm(h: number, m: number): string {
  const safeH = Math.max(0, Math.min(23, h));
  const safeM = Math.max(0, Math.min(59, m));
  return `${pad2(safeH)}:${pad2(safeM)}`;
}

function buildValidDateKey(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return toDateKey(d);
}

function resolveDayMonth(day: number, month: number, ref: Date): string | null {
  const year = ref.getFullYear();
  const candidate = buildValidDateKey(year, month, day);
  if (!candidate) return null;
  return candidate;
}

function resolveDayOnly(day: number, ref: Date): string | null {
  let year = ref.getFullYear();
  let month = ref.getMonth() + 1;
  if (day < ref.getDate()) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return buildValidDateKey(year, month, day);
}

/**
 * Resolve Vietnamese weekday (Monday=0 .. Sunday=6)
 * modifier: 'this' ('tuần này') | 'next' ('tuần sau'/'tuần tới') | null (nearest upcoming)
 */
function resolveWeekday(targetMonIdx: number, modifier: 'this' | 'next' | null, ref: Date): string {
  const refKey = toDateKey(ref);
  const currentMonIdx = getMondayIndex(ref);

  if (modifier === 'this') {
    const diff = targetMonIdx - currentMonIdx;
    return addDays(refKey, diff);
  }
  if (modifier === 'next') {
    const daysToNextMonday = 7 - currentMonIdx;
    return addDays(refKey, daysToNextMonday + targetMonIdx);
  }

  // Nearest upcoming (if same day, take today; if passed this week, take next week)
  let diff = targetMonIdx - currentMonIdx;
  if (diff < 0) diff += 7;
  return addDays(refKey, diff);
}

function parseWeekdayToken(token: string): number | null {
  const t = token.toLowerCase().trim();
  if (t === '2' || t === 'hai') return 0;
  if (t === '3' || t === 'ba') return 1;
  if (t === '4' || t === 'tư' || t === 'bốn') return 2;
  if (t === '5' || t === 'năm') return 3;
  if (t === '6' || t === 'sáu') return 4;
  if (t === '7' || t === 'bảy' || t === 'bẩy') return 5;
  return null;
}

function stripMatch(text: string, matched: string): string {
  return text.replace(matched, ' ');
}

function parseSingleTimeExpr(
  hourStr: string,
  sepStr: string | undefined,
  minStr: string | undefined,
  periodStr: string | undefined,
  fallbackPeriod: PeriodHint['period'] = null
): { hour: number; minute: number; period: PeriodHint['period'] } {
  let hour = parseInt(hourStr, 10);
  let minute = 0;
  const sep = (sepStr || '').toLowerCase().trim();

  if (sep.includes('rưỡi')) {
    minute = 30;
  } else if (sep.includes('kém')) {
    const minus = parseInt(minStr || '0', 10);
    hour = hour - 1;
    if (hour < 0) hour = 23;
    minute = Math.max(0, 60 - minus);
  } else if (minStr) {
    minute = parseInt(minStr, 10);
  }

  const explicitPeriod = normalizePeriodWord(periodStr);
  const period = explicitPeriod || fallbackPeriod;
  hour = applyVietnamesePeriod(hour, period);

  return { hour, minute, period };
}

export function parseVietnameseVoiceInput(
  input: string,
  referenceDate: Date = new Date(),
  glossary: GlossaryEntry[] = []
): ParsedVoiceResult {
  const rawText = input.trim();
  const normalizedInput = normalizeVietnameseVoiceText(rawText, glossary);
  const todayKey = toDateKey(referenceDate);

  let working = ` ${normalizedInput} `;
  let kind: 'task' | 'event' = 'task';
  let priority: PriorityLevel = 'important';
  let hasExplicitPriority = false;
  let startDate = '';
  let endDate = '';
  let hasExplicitDate = false;
  let isAllDay = false;
  let startTime = '';
  let endTime = '';
  let hasExplicitTime = false;
  let reminderMinutesBefore: number | null = null;

  // Detect explicit event keywords
  if (/(?:^|\s)(?:sự kiện|cuộc họp|họp|sinh nhật|du lịch|công tác|hội nghị|tiệc)(?=\s|$)/i.test(working)) {
    // Only bias to event if user explicitly says "sự kiện"
    if (/(?:^|\s)(?:tạo\s+sự\s+kiện|thêm\s+sự\s+kiện|sự\s+kiện)(?=\s|$)/i.test(working)) {
      kind = 'event';
    }
  }

  // 1. REMINDER EXTRACTION
  const reminderPatterns: { re: RegExp; resolve: (m: RegExpMatchArray) => number }[] = [
    {
      re: /(?:nhắc(?:\s+nhở)?\s+)?(?:trước\s+)(\d+)\s*(tiếng|giờ)/i,
      resolve: (m) => parseInt(m[1], 10) * 60,
    },
    {
      re: /(?:nhắc(?:\s+nhở)?\s+)?(?:trước\s+)(\d+)\s*phút/i,
      resolve: (m) => parseInt(m[1], 10),
    },
    {
      re: /nhắc\s+đúng\s+giờ/i,
      resolve: () => 0,
    },
  ];

  for (const pat of reminderPatterns) {
    const m = working.match(pat.re);
    if (m) {
      reminderMinutesBefore = pat.resolve(m);
      working = stripMatch(working, m[0]);
      break;
    }
  }

  // 2. PRIORITY EXTRACTION (longest phrases first)
  const priorityPatterns: { re: RegExp; level: PriorityLevel }[] = [
    {
      re: /(?:^|\s)(?:quan trọng và gấp|gấp và quan trọng|rất gấp|khẩn cấp|cực gấp|ưu tiên cao)(?=\s|[.,!?]|$)/i,
      level: 'urgent_important',
    },
    {
      re: /(?:^|\s)(?:để sau|không gấp|lúc rảnh|khi rảnh|rảnh làm)(?=\s|[.,!?]|$)/i,
      level: 'later',
    },
    {
      re: /(?:^|\s)(?:quan trọng)(?=\s|[.,!?]|$)/i,
      level: 'important',
    },
    {
      re: /(?:^|\s)(?:gấp|làm ngay|ngay lập tức)(?=\s|[.,!?]|$)/i,
      level: 'urgent',
    },
  ];

  for (const pat of priorityPatterns) {
    const m = working.match(pat.re);
    if (m) {
      priority = pat.level;
      hasExplicitPriority = true;
      working = stripMatch(working, m[0]);
      break;
    }
  }

  // 3. MULTI-DAY DATE RANGE EXTRACTION
  // Pattern A: "từ 15/12 đến 17/12" or "từ ngày 15/12 đến ngày 17/12"
  const rangeSlashRe =
    /(?:từ\s+)?(?:ngày\s+)?(\d{1,2})[/.-](\d{1,2})(?:\s*(?:đến|tới|-|–)\s*)(?:ngày\s+)?(\d{1,2})[/.-](\d{1,2})/i;
  // Pattern B: "từ ngày 15 đến ngày 17 tháng 12" or "từ 15 đến 17 tháng 12"
  const rangeWordSameMonthRe =
    /(?:từ\s+)?(?:ngày\s+|mùng\s+)?(\d{1,2})(?:\s*(?:đến|tới|-|–)\s*)(?:ngày\s+|mùng\s+)?(\d{1,2})\s*(?:tháng|thg)\s*(\d{1,2})/i;
  // Pattern C: "từ ngày 28 tháng 12 đến ngày 2 tháng 1"
  const rangeWordDiffMonthRe =
    /(?:từ\s+)?(?:ngày\s+|mùng\s+)?(\d{1,2})\s*(?:tháng|thg)\s*(\d{1,2})(?:\s*(?:đến|tới|-|–)\s*)(?:ngày\s+|mùng\s+)?(\d{1,2})\s*(?:tháng|thg)\s*(\d{1,2})/i;

  const mRangeSlash = working.match(rangeSlashRe);
  const mRangeWordDiff = !mRangeSlash ? working.match(rangeWordDiffMonthRe) : null;
  const mRangeWordSame = !mRangeSlash && !mRangeWordDiff ? working.match(rangeWordSameMonthRe) : null;

  if (mRangeSlash) {
    const s = resolveDayMonth(parseInt(mRangeSlash[1], 10), parseInt(mRangeSlash[2], 10), referenceDate);
    const e = resolveDayMonth(parseInt(mRangeSlash[3], 10), parseInt(mRangeSlash[4], 10), referenceDate);
    if (s && e) {
      startDate = s;
      endDate = e >= s ? e : s;
      hasExplicitDate = true;
      kind = 'event';
      isAllDay = true;
      working = stripMatch(working, mRangeSlash[0]);
    }
  } else if (mRangeWordDiff) {
    const s = resolveDayMonth(parseInt(mRangeWordDiff[1], 10), parseInt(mRangeWordDiff[2], 10), referenceDate);
    let eYear = referenceDate.getFullYear();
    const m1 = parseInt(mRangeWordDiff[2], 10);
    const m2 = parseInt(mRangeWordDiff[4], 10);
    if (m2 < m1) eYear += 1;
    const e = buildValidDateKey(eYear, m2, parseInt(mRangeWordDiff[3], 10));
    if (s && e) {
      startDate = s;
      endDate = e >= s ? e : s;
      hasExplicitDate = true;
      kind = 'event';
      isAllDay = true;
      working = stripMatch(working, mRangeWordDiff[0]);
    }
  } else if (mRangeWordSame) {
    const month = parseInt(mRangeWordSame[3], 10);
    const s = resolveDayMonth(parseInt(mRangeWordSame[1], 10), month, referenceDate);
    const e = resolveDayMonth(parseInt(mRangeWordSame[2], 10), month, referenceDate);
    if (s && e) {
      startDate = s;
      endDate = e >= s ? e : s;
      hasExplicitDate = true;
      kind = 'event';
      isAllDay = true;
      working = stripMatch(working, mRangeWordSame[0]);
    }
  }

  // 4. TIME RANGE EXTRACTION (e.g. "từ 12 giờ đến 13 giờ", "2 giờ đến 3 rưỡi chiều", "từ 14h đến 15h30")
  const timeUnit = `(?:giờ\\s*rưỡi|rưỡi|giờ\\s*kém\\s*\\d{1,2}|giờ\\s*\\d{1,2}|giờ|h\\d{1,2}|h|:\\d{2})`;
  const periodWord = `(?:sáng|trưa|chiều|tối|đêm)`;
  const timeRangeRe = new RegExp(
    `(?:từ\\s+)?(?:lúc\\s+)?(\\d{1,2})\\s*(giờ\\s*rưỡi|rưỡi|giờ\\s*kém|giờ|h|:)?\\s*(\\d{1,2})?\\s*(${periodWord})?\\s*(?:đến|tới|-|–)\\s*(\\d{1,2})\\s*(giờ\\s*rưỡi|rưỡi|giờ\\s*kém|giờ|h|:)?\\s*(\\d{1,2})?\\s*(${periodWord})?(?=\\s|[.,!?]|$)`,
    'i'
  );

  // Only match timeRangeRe when at least one side has an explicit time indicator (giờ/rưỡi/h/: or period)
  const mTimeRange = working.match(timeRangeRe);
  if (mTimeRange) {
    const [, h1, sep1, min1, p1, h2, sep2, min2, p2] = mTimeRange;
    const hasTimeIndicator = Boolean(sep1 || sep2 || p1 || p2);
    if (hasTimeIndicator) {
      const endPeriod = normalizePeriodWord(p2);
      const startPeriod = normalizePeriodWord(p1);
      const parsedEnd = parseSingleTimeExpr(h2, sep2, min2, p2, startPeriod);
      const parsedStart = parseSingleTimeExpr(h1, sep1, min1, p1, endPeriod);

      // If user said "11 giờ đến 1 giờ chiều", 11 should stay 11:00 not 23:00
      if (!startPeriod && endPeriod === 'chieu' && parseInt(h1, 10) >= 10 && parseInt(h1, 10) <= 12) {
        parsedStart.hour = parseInt(h1, 10);
      }

      startTime = formatHHmm(parsedStart.hour, parsedStart.minute);
      endTime = formatHHmm(parsedEnd.hour, parsedEnd.minute);
      hasExplicitTime = true;
      isAllDay = false;
      kind = 'event';
      working = stripMatch(working, mTimeRange[0]);
    }
  }

  // 5. SINGLE TIME EXTRACTION (if no time range matched)
  if (!hasExplicitTime) {
    const allDayMatch = working.match(/(?:^|\s)(cả\s+ngày|nguyên\s+ngày)(?=\s|[.,!?]|$)/i);
    if (allDayMatch) {
      isAllDay = true;
      hasExplicitTime = true;
      working = stripMatch(working, allDayMatch[0]);
    } else {
      // Match "8 giờ kém 15 sáng", "8 giờ rưỡi tối", "8 rưỡi", "14h15", "16 giờ", "8:30 chiều"
      const singleTimePatterns = [
        // "8 giờ kém 15 [sáng|chiều|tối]"
        /(?:vào\s+lúc\s+|lúc\s+)?(\d{1,2})\s*(giờ\s*kém)\s*(\d{1,2})\s*(sáng|trưa|chiều|tối|đêm)?(?=\s|[.,!?]|$)/i,
        // "8 giờ rưỡi" or "8 rưỡi"
        /(?:vào\s+lúc\s+|lúc\s+)?(\d{1,2})\s*(giờ\s*rưỡi|rưỡi)\s*(sáng|trưa|chiều|tối|đêm)?(?=\s|[.,!?]|$)/i,
        // "14h15" or "14:15" or "8 giờ 30"
        /(?:vào\s+lúc\s+|lúc\s+)?(\d{1,2})\s*(giờ|h|:)\s*(\d{1,2})\s*(?:phút)?\s*(sáng|trưa|chiều|tối|đêm)?(?=\s|[.,!?]|$)/i,
        // "16 giờ" or "2 giờ chiều" or "7h tối"
        /(?:vào\s+lúc\s+|lúc\s+)?(\d{1,2})\s*(giờ|h)\s*(sáng|trưa|chiều|tối|đêm)?(?=\s|[.,!?]|$)/i,
      ];

      for (let i = 0; i < singleTimePatterns.length; i++) {
        const m = working.match(singleTimePatterns[i]);
        if (m) {
          let parsed: { hour: number; minute: number };
          if (i === 0) {
            parsed = parseSingleTimeExpr(m[1], 'kém', m[3], m[4]);
          } else if (i === 1) {
            parsed = parseSingleTimeExpr(m[1], 'rưỡi', undefined, m[3]);
          } else if (i === 2) {
            parsed = parseSingleTimeExpr(m[1], m[2], m[3], m[4]);
          } else {
            parsed = parseSingleTimeExpr(m[1], m[2], undefined, m[3]);
          }
          if (parsed.hour >= 0 && parsed.hour <= 23 && parsed.minute >= 0 && parsed.minute <= 59) {
            startTime = formatHHmm(parsed.hour, parsed.minute);
            hasExplicitTime = true;
            isAllDay = false;
            working = stripMatch(working, m[0]);
            break;
          }
        }
      }
    }
  }
  void timeUnit;

  // 6. SINGLE DATE EXTRACTION (if no multi-day range matched)
  // 6.0 Vietnamese Lunar dates first (so "ngày 15 tháng 8 âm" or "rằm tháng này" doesn't get caught as solar)
  if (!hasExplicitDate) {
    // 6.0a "ngày X tháng Y âm [lịch]" or "mùng X tháng Y âm [lịch]" or "rằm tháng Y [âm]"
    const lunarFullRe =
      /(?:vào\s+)?(?:(?:ngày\s+|mùng\s+|mồng\s+)?(\d{1,2})|(rằm))\s*(?:tháng|thg)\s*(\d{1,2})\s*(?:âm(?:\s+lịch)?|âl)(?=\s|[.,!?]|$)/i;
    const mLunarFull = working.match(lunarFullRe);
    if (mLunarFull) {
      const lDay = mLunarFull[2] ? 15 : parseInt(mLunarFull[1], 10);
      const lMonth = parseInt(mLunarFull[3], 10);
      const resolved = resolveUpcomingLunarToSolar(lDay, lMonth, referenceDate);
      if (resolved) {
        startDate = resolved;
        endDate = resolved;
        hasExplicitDate = true;
        working = stripMatch(working, mLunarFull[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6.0b "rằm tháng này" / "rằm âm lịch" / "rằm"
    const lunarRamRe =
      /(?:vào\s+)?(?:ngày\s+)?rằm(?:\s+tháng\s+này|\s+âm(?:\s+lịch)?|\s+âl)?(?=\s|[.,!?]|$)/i;
    const mRam = working.match(lunarRamRe);
    if (mRam) {
      const resolved = resolveUpcomingLunarToSolar(15, null, referenceDate);
      if (resolved) {
        startDate = resolved;
        endDate = resolved;
        hasExplicitDate = true;
        working = stripMatch(working, mRam[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6.0c "mùng 1 âm lịch" / "ngày 15 âm lịch" / "15 âm"
    const lunarDayOnlyRe =
      /(?:vào\s+)?(?:ngày\s+|mùng\s+|mồng\s+)?(\d{1,2})\s*(?:âm(?:\s+lịch)?|âl)(?=\s|[.,!?]|$)/i;
    const mLunarDay = working.match(lunarDayOnlyRe);
    if (mLunarDay) {
      const lDay = parseInt(mLunarDay[1], 10);
      const resolved = resolveUpcomingLunarToSolar(lDay, null, referenceDate);
      if (resolved) {
        startDate = resolved;
        endDate = resolved;
        hasExplicitDate = true;
        working = stripMatch(working, mLunarDay[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6a. Explicit DD/MM
    const slashDateRe = /(?:vào\s+)?(?:ngày\s+)?(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?(?=\s|[.,!?]|$)/i;
    const mSlash = working.match(slashDateRe);
    if (mSlash) {
      const day = parseInt(mSlash[1], 10);
      const month = parseInt(mSlash[2], 10);
      let year = referenceDate.getFullYear();
      if (mSlash[3]) {
        const rawY = parseInt(mSlash[3], 10);
        year = rawY < 100 ? 2000 + rawY : rawY;
      }
      const key = buildValidDateKey(year, month, day);
      if (key) {
        startDate = key;
        endDate = key;
        hasExplicitDate = true;
        working = stripMatch(working, mSlash[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6b. "ngày 15 tháng 12" or "mùng 5 tháng 1"
    const wordDateMonthRe =
      /(?:vào\s+)?(?:ngày\s+|mùng\s+|mồng\s+)(\d{1,2})\s*(?:tháng|thg)\s*(\d{1,2})(?=\s|[.,!?]|$)/i;
    const mWordDM = working.match(wordDateMonthRe);
    if (mWordDM) {
      const key = resolveDayMonth(
        parseInt(mWordDM[1], 10),
        parseInt(mWordDM[2], 10),
        referenceDate
      );
      if (key) {
        startDate = key;
        endDate = key;
        hasExplicitDate = true;
        working = stripMatch(working, mWordDM[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6c. Relative phrases
    const relPatterns: { re: RegExp; resolve: () => string }[] = [
      {
        re: /(?:^|\s)(?:vào\s+)?đầu\s+tuần\s+(?:sau|tới)(?=\s|[.,!?]|$)/i,
        resolve: () => resolveWeekday(0, 'next', referenceDate),
      },
      {
        re: /(?:^|\s)(?:vào\s+)?cuối\s+tuần(?:\s+này)?(?=\s|[.,!?]|$)/i,
        resolve: () => resolveWeekday(5, null, referenceDate), // Thứ 7
      },
      {
        re: /(?:^|\s)(?:vào\s+)?(?:ngày\s+mốt|ngày\s+kia|mốt)(?=\s|[.,!?]|$)/i,
        resolve: () => addDays(todayKey, 2),
      },
      {
        re: /(?:^|\s)(?:vào\s+)?(?:ngày\s+mai|sáng\s+mai|trưa\s+mai|chiều\s+mai|tối\s+mai|mai)(?=\s|[.,!?]|$)/i,
        resolve: () => addDays(todayKey, 1),
      },
      {
        re: /(?:^|\s)(?:vào\s+)?(?:hôm\s+nay|tối\s+nay|chiều\s+nay|sáng\s+nay|trưa\s+nay)(?=\s|[.,!?]|$)/i,
        resolve: () => todayKey,
      },
    ];

    for (const pat of relPatterns) {
      const m = working.match(pat.re);
      if (m) {
        startDate = pat.resolve();
        endDate = startDate;
        hasExplicitDate = true;
        working = stripMatch(working, m[0]);
        break;
      }
    }
  }

  if (!hasExplicitDate) {
    // 6d. Weekday: "thứ 2" .. "thứ 7", "chủ nhật", optional "tuần này" / "tuần sau"
    const weekdayRe =
      /(?:^|\s)(?:vào\s+)?(?:thứ\s*(2|3|4|5|6|7|hai|ba|tư|bốn|năm|sáu|bảy|bẩy)|chủ\s+nhật|cn)(?:\s+(tuần\s+này|tuần\s+sau|tuần\s+tới))?(?=\s|[.,!?]|$)/i;
    const mWd = working.match(weekdayRe);
    if (mWd) {
      const isSunday = /chủ\s+nhật|cn/i.test(mWd[0]);
      const monIdx = isSunday ? 6 : parseWeekdayToken(mWd[1] || '');
      if (monIdx !== null) {
        const modStr = (mWd[2] || '').toLowerCase();
        const mod: 'this' | 'next' | null = modStr.includes('này')
          ? 'this'
          : modStr.includes('sau') || modStr.includes('tới')
            ? 'next'
            : null;
        startDate = resolveWeekday(monIdx, mod, referenceDate);
        endDate = startDate;
        hasExplicitDate = true;
        working = stripMatch(working, mWd[0]);
      }
    }
  }

  if (!hasExplicitDate) {
    // 6e. Day only: "ngày 20", "mùng 5"
    const dayOnlyRe = /(?:vào\s+)?(?:ngày\s+|mùng\s+|mồng\s+)(\d{1,2})(?=\s|[.,!?]|$)/i;
    const mDayOnly = working.match(dayOnlyRe);
    if (mDayOnly) {
      const key = resolveDayOnly(parseInt(mDayOnly[1], 10), referenceDate);
      if (key) {
        startDate = key;
        endDate = key;
        hasExplicitDate = true;
        working = stripMatch(working, mDayOnly[0]);
      }
    }
  }

  // Default date behavior:
  // - If priority is 'later' and no date/time spoken -> leave date empty ''
  // - Otherwise default to todayKey so it appears right away
  if (!hasExplicitDate) {
    if (priority === 'later' && !hasExplicitTime && kind === 'task') {
      startDate = '';
      endDate = '';
    } else {
      startDate = todayKey;
      endDate = todayKey;
    }
  }

  // If event has startTime but no endTime, default endTime = +1h
  if (kind === 'event' && startTime && !endTime) {
    const [h, m] = startTime.split(':').map(Number);
    endTime = formatHHmm((h + 1) % 24, m);
  }

  // 7. CLEAN TITLE
  let cleaned = working
    .replace(/^(?:\s*(?:nhắc\s+tôi|nhắc\s+mình|nhắc\s+nhở|nhắc|thêm\s+công\s+việc|tạo\s+công\s+việc|thêm\s+việc|công\s+việc|thêm\s+sự\s+kiện|tạo\s+sự\s+kiện|sự\s+kiện|đặt\s+lịch|lên\s+lịch|thêm\s+lịch|lịch)\s+)+/i, ' ')
    .replace(/(?:^|\s)(?:vào\s+lúc|vào\s+ngày|lúc|vào)(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '')
    .trim();

  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  } else {
    cleaned = rawText;
  }

  return {
    rawText,
    kind,
    title: cleaned,
    priority,
    color: EVENT_COLORS[4].hex,
    startDate,
    endDate: endDate || startDate,
    isAllDay,
    startTime,
    endTime,
    reminderMinutesBefore,
    hasExplicitDate,
    hasExplicitTime,
    hasExplicitPriority,
  };
}
