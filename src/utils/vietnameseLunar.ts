/**
 * Vietnamese Astronomical Lunar Calendar (UTC+7)
 * Based on Hồ Ngọc Đức's canonical astronomical algorithm:
 * Julian Day Number, New Moon (Điểm Sóc), Sun Longitude (Kinh độ Mặt Trời), and Leap Months.
 */

const PI = Math.PI;
const VN_TIMEZONE = 7;

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

function INT(d: number): number {
  return Math.floor(d);
}

/** Convert Gregorian date (dd, mm, yy) to Julian Day Number */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    INT((153 * m + 2) / 5) +
    365 * y +
    INT(y / 4) -
    INT(y / 100) +
    INT(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

/** Convert Julian Day Number back to Gregorian [day, month, year] */
export function jdToDate(jd: number): [number, number, number] {
  let a: number;
  let b: number;
  let c: number;
  if (jd > 2299160) {
    a = jd + 32044;
    b = INT((4 * a + 3) / 146097);
    c = a - INT((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = INT((4 * c + 3) / 1461);
  const e = c - INT((1461 * d) / 4);
  const m = INT((5 * e + 2) / 153);
  const day = e - INT((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * INT(m / 10);
  const year = b * 100 + d - 4800 + INT(m / 10);
  return [day, month, year];
}

/** Compute Julian Day Number of the k-th new moon after 1900-01-01 (Jean Meeus) */
function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 =
    (0.1734 - 0.000393 * T) * Math.sin(M * dr) +
    0.0021 * Math.sin(2 * dr * M) -
    0.4068 * Math.sin(Mpr * dr) +
    0.0161 * Math.sin(dr * 2 * Mpr) -
    0.0004 * Math.sin(dr * 3 * Mpr) +
    0.0104 * Math.sin(dr * 2 * F) -
    0.0051 * Math.sin(dr * (M + Mpr)) -
    0.0074 * Math.sin(dr * (M - Mpr)) +
    0.0004 * Math.sin(dr * (2 * F + M)) -
    0.0004 * Math.sin(dr * (2 * F - M)) -
    0.0006 * Math.sin(dr * (2 * F + Mpr)) +
    0.001 * Math.sin(dr * (2 * F - Mpr)) +
    0.0005 * Math.sin(dr * (2 * Mpr + M));
  let deltat: number;
  if (T < -11) {
    deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  const JdNew = Jd1 + C1 - deltat;
  return INT(JdNew + 0.5 + timeZone / 24);
}

/** Sun longitude sector (0..11) at 00:00 local time on Julian Day `dayNumber` */
function getSunLongitude(dayNumber: number, timeZone: number): number {
  const T = (dayNumber - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L = L * dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return INT((L / PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

/** Core conversion: Gregorian (dd, mm, yy) -> [lunarDay, lunarMonth, lunarYear, isLeap] */
export function convertSolar2Lunar(
  dd: number,
  mm: number,
  yy: number,
  timeZone: number = VN_TIMEZONE
): [number, number, number, boolean] {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth = lunarMonth - 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return [lunarDay, lunarMonth, lunarYear, lunarLeap];
}

/** Reverse conversion: Lunar -> Gregorian [day, month, year] (or null if invalid) */
export function convertLunar2Solar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  lunarLeap: boolean = false,
  timeZone: number = VN_TIMEZONE
): [number, number, number] | null {
  let a11: number;
  let b11: number;
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, timeZone);
    b11 = getLunarMonth11(lunarYear, timeZone);
  } else {
    a11 = getLunarMonth11(lunarYear, timeZone);
    b11 = getLunarMonth11(lunarYear + 1, timeZone);
  }
  let off = lunarMonth - 11;
  if (off < 0) off += 12;
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) leapMonth += 12;
    if (lunarLeap && lunarMonth !== leapMonth) {
      return null;
    } else if (lunarLeap || off >= leapOff) {
      off += 1;
    }
  }
  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  const monthStart = getNewMoonDay(k + off, timeZone);
  return jdToDate(monthStart + lunarDay - 1);
}

export interface LunarDateInfo {
  lunarDay: number;
  lunarMonth: number;
  lunarYear: number;
  isLeapMonth: boolean;
  /** Compact cell text: "1/11", "1/11N", or "15" */
  compactLabel: string;
  /** Short full text: "7/11" or "7/11 nhuận" */
  shortLabel: string;
  /** Can Chi of day, month, year */
  canChiDay: string;
  canChiMonth: string;
  canChiYear: string;
  /** Full Can Chi string: "Ngày Giáp Tý · Tháng Canh Tý · Năm Bính Ngọ" */
  canChiFull: string;
  /** Special Vietnamese lunar holiday name if applicable */
  holidayName: string | null;
  /** True for Mùng 1, Rằm (15), or Vietnamese lunar holiday */
  isSpecialDay: boolean;
}

function getVietnameseLunarHoliday(
  lunarDay: number,
  lunarMonth: number,
  isLeapMonth: boolean,
  isGiaoThua: boolean
): string | null {
  if (isLeapMonth) return null;
  if (isGiaoThua) return 'Giao Thừa (Tất Niên)';
  if (lunarMonth === 1 && lunarDay === 1) return 'Mùng 1 Tết Nguyên Đán';
  if (lunarMonth === 1 && lunarDay === 2) return 'Mùng 2 Tết Nguyên Đán';
  if (lunarMonth === 1 && lunarDay === 3) return 'Mùng 3 Tết Nguyên Đán';
  if (lunarMonth === 1 && lunarDay === 15) return 'Rằm tháng Giêng';
  if (lunarMonth === 3 && lunarDay === 10) return 'Giỗ Tổ Hùng Vương';
  if (lunarMonth === 4 && lunarDay === 15) return 'Lễ Phật Đản';
  if (lunarMonth === 5 && lunarDay === 5) return 'Tết Đoan Ngọ';
  if (lunarMonth === 7 && lunarDay === 15) return 'Lễ Vu Lan';
  if (lunarMonth === 8 && lunarDay === 15) return 'Tết Trung Thu';
  if (lunarMonth === 12 && lunarDay === 23) return 'Ông Công Ông Táo';
  return null;
}

const lunarCache = new Map<string, LunarDateInfo>();

export function getLunarDate(dateInput: Date | string): LunarDateInfo {
  let dd: number;
  let mm: number;
  let yy: number;
  let cacheKey: string;

  if (typeof dateInput === 'string') {
    cacheKey = dateInput;
    const cached = lunarCache.get(cacheKey);
    if (cached) return cached;
    const parts = dateInput.split('-').map(Number);
    yy = parts[0];
    mm = parts[1];
    dd = parts[2];
  } else {
    yy = dateInput.getFullYear();
    mm = dateInput.getMonth() + 1;
    dd = dateInput.getDate();
    cacheKey = `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    const cached = lunarCache.get(cacheKey);
    if (cached) return cached;
  }

  const [lunarDay, lunarMonth, lunarYear, isLeapMonth] = convertSolar2Lunar(dd, mm, yy, VN_TIMEZONE);
  const jd = jdFromDate(dd, mm, yy);

  // Check Giao Thừa (tomorrow is 1/1 Lunar)
  const tomorrowDate = jdToDate(jd + 1);
  const [nextLDay, nextLMonth, , nextLLeap] = convertSolar2Lunar(
    tomorrowDate[0],
    tomorrowDate[1],
    tomorrowDate[2],
    VN_TIMEZONE
  );
  const isGiaoThua = lunarMonth === 12 && !isLeapMonth && nextLDay === 1 && nextLMonth === 1 && !nextLLeap;

  // Can Chi calculations
  const canChiDay = `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;
  const canChiMonth = `${CAN[(lunarYear * 12 + lunarMonth + 3) % 10]} ${CHI[(lunarMonth + 1) % 12]}`;
  const canChiYear = `${CAN[(lunarYear + 6) % 10]} ${CHI[(lunarYear + 8) % 12]}`;
  const canChiFull = `Ngày ${canChiDay} · Tháng ${canChiMonth} · Năm ${canChiYear}`;

  const leapSuffix = isLeapMonth ? ' nhuận' : '';
  const compactLabel =
    lunarDay === 1
      ? `${lunarDay}/${lunarMonth}${isLeapMonth ? 'N' : ''}`
      : `${lunarDay}`;
  const shortLabel = `${lunarDay}/${lunarMonth}${leapSuffix}`;

  const holidayName = getVietnameseLunarHoliday(lunarDay, lunarMonth, isLeapMonth, isGiaoThua);
  const isSpecialDay = lunarDay === 1 || lunarDay === 15 || Boolean(holidayName);

  const info: LunarDateInfo = {
    lunarDay,
    lunarMonth,
    lunarYear,
    isLeapMonth,
    compactLabel,
    shortLabel,
    canChiDay,
    canChiMonth,
    canChiYear,
    canChiFull,
    holidayName,
    isSpecialDay,
  };

  lunarCache.set(cacheKey, info);
  return info;
}

/** Lunar month span label for a Gregorian month header, e.g. "Tháng 10 – 11 ÂL" */
export function getLunarMonthRangeLabel(year: number, monthIndex: number): string {
  const first = getLunarDate(new Date(year, monthIndex, 1));
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const last = getLunarDate(new Date(year, monthIndex, lastDay));
  if (first.lunarMonth === last.lunarMonth && first.isLeapMonth === last.isLeapMonth) {
    return `Tháng ${first.lunarMonth}${first.isLeapMonth ? ' nhuận' : ''} ÂL`;
  }
  return `Tháng ${first.lunarMonth} – ${last.lunarMonth} ÂL`;
}

/**
 * Find the nearest upcoming Gregorian date key (YYYY-MM-DD) for a target lunar day & optional lunar month
 * starting from `refDate` (UTC+7).
 */
export function resolveUpcomingLunarToSolar(
  targetLunarDay: number,
  targetLunarMonth: number | null,
  refDate: Date = new Date()
): string | null {
  const refLunar = getLunarDate(refDate);
  const refJd = jdFromDate(refDate.getDate(), refDate.getMonth() + 1, refDate.getFullYear());

  // If no month specified (e.g., "mùng 1 âm lịch", "rằm tháng này", "ngày 15 âm lịch")
  if (targetLunarMonth === null) {
    let m = refLunar.lunarMonth;
    let y = refLunar.lunarYear;
    for (let step = 0; step < 3; step++) {
      const solar = convertLunar2Solar(targetLunarDay, m, y, false, VN_TIMEZONE);
      if (solar) {
        const candJd = jdFromDate(solar[0], solar[1], solar[2]);
        if (candJd >= refJd) {
          return `${solar[2]}-${String(solar[1]).padStart(2, '0')}-${String(solar[0]).padStart(2, '0')}`;
        }
      }
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return null;
  }

  // Specific lunar day & month (e.g. "ngày 15 tháng 8 âm")
  for (let yOffset = 0; yOffset <= 1; yOffset++) {
    const solar = convertLunar2Solar(
      targetLunarDay,
      targetLunarMonth,
      refLunar.lunarYear + yOffset,
      false,
      VN_TIMEZONE
    );
    if (solar) {
      const candJd = jdFromDate(solar[0], solar[1], solar[2]);
      if (candJd >= refJd) {
        return `${solar[2]}-${String(solar[1]).padStart(2, '0')}-${String(solar[0]).padStart(2, '0')}`;
      }
    }
  }
  return null;
}
