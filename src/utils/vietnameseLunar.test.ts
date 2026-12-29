import assert from 'node:assert/strict';
import { getLunarDate, resolveUpcomingLunarToSolar } from './vietnameseLunar';

// Known canonical Vietnamese Lunar dates (UTC+7):
// 1. 2025-01-29 = 1/1/2025 ÂL (Tết Ất Tỵ)
const tet2025 = getLunarDate('2025-01-29');
assert.equal(tet2025.lunarDay, 1);
assert.equal(tet2025.lunarMonth, 1);
assert.equal(tet2025.lunarYear, 2025);
assert.equal(tet2025.canChiYear, 'Ất Tỵ');
assert.equal(tet2025.holidayName, 'Mùng 1 Tết Nguyên Đán');

// 2. 2026-02-17 = 1/1/2026 ÂL (Tết Bính Ngọ)
const tet2026 = getLunarDate('2026-02-17');
assert.equal(tet2026.lunarDay, 1);
assert.equal(tet2026.lunarMonth, 1);
assert.equal(tet2026.lunarYear, 2026);
assert.equal(tet2026.canChiYear, 'Bính Ngọ');
assert.equal(tet2026.holidayName, 'Mùng 1 Tết Nguyên Đán');

// 3. 2026-02-16 = Giao Thừa 2025 (29 tháng Chạp năm Ất Tỵ)
const giaoThua2026 = getLunarDate('2026-02-16');
assert.equal(giaoThua2026.holidayName, 'Giao Thừa (Tất Niên)');

// 4. 2026-12-15 = 7/11/2026 ÂL (Bính Ngọ)
const dec15 = getLunarDate('2026-12-15');
assert.equal(dec15.lunarDay, 7);
assert.equal(dec15.lunarMonth, 11);
assert.equal(dec15.lunarYear, 2026);
assert.equal(dec15.canChiYear, 'Bính Ngọ');

// 5. 2027-02-06 = 1/1/2027 ÂL (Tết Đinh Mùi)
const tet2027 = getLunarDate('2027-02-06');
assert.equal(tet2027.lunarDay, 1);
assert.equal(tet2027.lunarMonth, 1);
assert.equal(tet2027.lunarYear, 2027);
assert.equal(tet2027.canChiYear, 'Đinh Mùi');

// 6. Reverse lookup: from 2026-12-15 (7/11 ÂL), upcoming Rằm (15 ÂL) = 2026-12-23
const nextRam = resolveUpcomingLunarToSolar(15, null, new Date(2026, 11, 15));
assert.equal(nextRam, '2026-12-23');
assert.equal(getLunarDate('2026-12-23').lunarDay, 15);

console.log('All Vietnamese Lunar Calendar (UTC+7) tests passed!');
