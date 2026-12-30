import assert from 'node:assert/strict';
import { parseVietnameseVoiceInput } from './vietnameseVoiceParser.ts';

// Reference date: Tuesday, 2026-12-15
const REF = new Date(2026, 11, 15, 9, 0, 0);

const cases: { name: string; input: string; check: (r: ReturnType<typeof parseVietnameseVoiceInput>) => void }[] = [
  {
    name: 'Nhắc trả lời email lúc 16 giờ hôm nay gấp',
    input: 'Nhắc trả lời email lúc 16 giờ hôm nay gấp',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Trả lời email');
      assert.equal(r.startDate, '2026-12-15');
      assert.equal(r.startTime, '16:00');
      assert.equal(r.priority, 'urgent');
    },
  },
  {
    name: 'Ăn trưa với Minh từ 12 giờ đến 13 giờ thứ Sáu',
    input: 'Ăn trưa với Minh từ 12 giờ đến 13 giờ thứ Sáu',
    check: (r) => {
      assert.equal(r.kind, 'event');
      assert.equal(r.title, 'Ăn trưa với Minh');
      assert.equal(r.startDate, '2026-12-18'); // Friday of that week
      assert.equal(r.startTime, '12:00');
      assert.equal(r.endTime, '13:00');
    },
  },
  {
    name: 'Du lịch Đà Nẵng từ 15/12 đến 17/12',
    input: 'Du lịch Đà Nẵng từ 15/12 đến 17/12',
    check: (r) => {
      assert.equal(r.kind, 'event');
      assert.equal(r.title, 'Du lịch Đà Nẵng');
      assert.equal(r.startDate, '2026-12-15');
      assert.equal(r.endDate, '2026-12-17');
      assert.equal(r.isAllDay, true);
    },
  },
  {
    name: 'Họp với đối tác 2 giờ đến 3 rưỡi chiều ngày mai nhắc trước 30 phút',
    input: 'Họp với đối tác 2 giờ đến 3 rưỡi chiều ngày mai nhắc trước 30 phút',
    check: (r) => {
      assert.equal(r.kind, 'event');
      assert.equal(r.title, 'Họp với đối tác');
      assert.equal(r.startDate, '2026-12-16');
      assert.equal(r.startTime, '14:00');
      assert.equal(r.endTime, '15:30');
      assert.equal(r.reminderMinutesBefore, 30);
    },
  },
  {
    name: 'Gửi báo cáo 8 giờ kém 15 sáng mốt quan trọng và gấp',
    input: 'Gửi báo cáo 8 giờ kém 15 sáng mốt quan trọng và gấp',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Gửi báo cáo');
      assert.equal(r.startDate, '2026-12-17');
      assert.equal(r.startTime, '07:45');
      assert.equal(r.priority, 'urgent_important');
    },
  },
  {
    name: 'Đọc sách để sau',
    input: 'Đọc sách để sau',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Đọc sách');
      assert.equal(r.priority, 'later');
      assert.equal(r.startDate, '');
    },
  },
  {
    name: 'Khám sức khỏe ngày 10 nhắc trước 1 tiếng',
    input: 'Khám sức khỏe ngày 10 nhắc trước 1 tiếng',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Khám sức khỏe');
      assert.equal(r.startDate, '2027-01-10'); // Day 10 already passed in Dec 2026 -> Jan 2027
      assert.equal(r.reminderMinutesBefore, 60);
    },
  },
  {
    name: 'Tập gym 7 giờ tối đầu tuần sau',
    input: 'Tập gym 7 giờ tối đầu tuần sau',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Tập gym');
      assert.equal(r.startDate, '2026-12-21'); // Next Monday
      assert.equal(r.startTime, '19:00');
    },
  },
  {
    name: 'Đi chùa rằm tháng này 8 giờ sáng',
    input: 'Đi chùa rằm tháng này 8 giờ sáng',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Đi chùa');
      assert.equal(r.startDate, '2026-12-23'); // 15/11/2026 ÂL
      assert.equal(r.startTime, '08:00');
    },
  },
  {
    name: 'Cúng ông Táo ngày 23 tháng 12 âm lịch',
    input: 'Cúng ông Táo ngày 23 tháng 12 âm lịch',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Cúng ông Táo');
      assert.equal(r.startDate, '2027-01-30'); // 23/12/2026 ÂL
    },
  },
  {
    name: 'Spoken numbers: Chạy bộ sáu giờ rưỡi tối ngài mai rất gặp',
    input: 'Chạy bộ sáu giờ rưỡi tối ngài mai rất gặp',
    check: (r) => {
      assert.equal(r.kind, 'task');
      assert.equal(r.title, 'Chạy bộ');
      assert.equal(r.startDate, '2026-12-16');
      assert.equal(r.startTime, '18:30');
      assert.equal(r.priority, 'urgent_important');
    },
  },
  {
    name: 'Spoken numbers: Họp mười bốn giờ mười lăm ngày hai mươi tháng mười hai nhắc trước ba mươi phút',
    input: 'Họp mười bốn giờ mười lăm ngày hai mươi tháng mười hai nhắc trước ba mươi phút',
    check: (r) => {
      assert.equal(r.title, 'Họp');
      assert.equal(r.startDate, '2026-12-20');
      assert.equal(r.startTime, '14:15');
      assert.equal(r.reminderMinutesBefore, 30);
    },
  },
  {
    name: 'Fuzzy: Gọi khách thứ tự 8 giờ rười cẩn cấp',
    input: 'Gọi khách thứ tự 8 giờ rười cẩn cấp',
    check: (r) => {
      assert.equal(r.title, 'Gọi khách');
      assert.equal(r.startDate, '2026-12-16'); // Wednesday after Tuesday 15/12
      assert.equal(r.startTime, '08:30');
      assert.equal(r.priority, 'urgent_important');
    },
  },
];

let passed = 0;
for (const c of cases) {
  const res = parseVietnameseVoiceInput(c.input, REF);
  try {
    c.check(res);
    passed++;
    console.log(`PASS: ${c.name}`);
  } catch (err) {
    console.error(`FAIL: ${c.name}`);
    console.error('Parsed:', res);
    throw err;
  }
}

console.log(`\nAll ${passed}/${cases.length} Vietnamese voice parser tests passed!`);
