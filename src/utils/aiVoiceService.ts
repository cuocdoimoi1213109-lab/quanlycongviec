import { GlossaryEntry, PriorityLevel } from '../types';
import { formatFullViDate, getCurrentTimeHHmm, getTodayKey } from './dateUtils';
import { getLunarDate } from './vietnameseLunar';
import { applyPersonalGlossary, ParsedVoiceResult } from './vietnameseVoiceParser';
import { EVENT_COLORS } from '../types';

export function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  const candidates = [
    'audio/mp4',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu âm thanh'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: 'Vui lòng nhập khóa Gemini API.' };
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Trả lời đúng 1 từ: OK' }] }],
        }),
      }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson?.error?.message || `HTTP ${res.status}`;
      return { ok: false, message: `Lỗi kết nối: ${msg}` };
    }
    return { ok: true, message: 'Kết nối Gemini 2.5 Flash thành công!' };
  } catch {
    return { ok: false, message: 'Không thể kết nối mạng tới Google AI.' };
  }
}

interface GeminiVoiceJson {
  rawTranscript?: string;
  type?: 'task' | 'event';
  title?: string;
  note?: string;
  dueDate?: string;
  dueTime?: string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  isAllDay?: boolean;
  priority?: PriorityLevel;
  reminderMinutesBefore?: number | null;
}

export async function transcribeAndParseWithGemini(
  audioBlob: Blob,
  apiKey: string,
  glossary: GlossaryEntry[] = [],
  now: Date = new Date()
): Promise<{ parsed: ParsedVoiceResult; rawTranscript: string; note: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Chưa cấu hình khóa Gemini API. Hãy nhập trong Studio Giao diện → Tiện ích.');
  }

  const base64Audio = await blobToBase64(audioBlob);
  const mimeType = audioBlob.type ? audioBlob.type.split(';')[0] : 'audio/mp4';

  const todayKey = getTodayKey();
  const currentTime = getCurrentTimeHHmm();
  const lunarToday = getLunarDate(todayKey);

  const glossaryHint =
    glossary.length > 0
      ? `\nTừ điển sửa lỗi cá nhân của người dùng (ưu tiên áp dụng):\n${glossary
          .map((g) => `- "${g.wrong}" -> "${g.correct}"`)
          .join('\n')}`
      : '';

  const systemPrompt = `Bạn là trợ lý nhận diện giọng nói tiếng Việt siêu chính xác cho ứng dụng Quản lý Công việc & Lịch trình cá nhân (múi giờ Việt Nam UTC+7).
Thời điểm hiện tại: ${formatFullViDate(todayKey)} (${todayKey}), lúc ${currentTime}.
Lịch Âm hôm nay: ngày ${lunarToday.lunarDay} tháng ${lunarToday.lunarMonth}${lunarToday.isLeapMonth ? ' nhuận' : ''} năm ${lunarToday.canChiYear}.
${glossaryHint}

Nhiệm vụ của bạn khi nghe đoạn ghi âm:
1. Chép lại nguyên văn chính xác tiếng Việt (hiểu tốt giọng Bắc - Trung - Nam, hiểu từ pha tiếng Anh như email, meeting, deadline, slide, review...).
2. Phân loại thành "event" (nếu là cuộc họp, hẹn ăn trưa, sự kiện có khung giờ từ-đến hoặc kéo dài nhiều ngày) hoặc "task" (công việc cần làm).
3. Quy đổi chính xác mọi mốc ngày tương đối ("hôm nay", "ngày mai", "mốt", "thứ 6 tuần sau", "cuối tuần", "mùng 1 âm lịch", "rằm tháng này") sang định dạng YYYY-MM-DD dựa trên ngày hiện tại ${todayKey}.
4. Quy đổi giờ sang định dạng 24h HH:mm (VD: "2 giờ chiều" -> "14:00", "6 rưỡi tối" -> "18:30", "8 giờ kém 15" -> "07:45").
5. Mức ưu tiên priority thuộc 1 trong 4 giá trị: "urgent_important" (quan trọng & gấp / khẩn cấp / rất gấp), "important" (quan trọng / mặc định), "urgent" (gấp / làm ngay), "later" (để sau / không gấp).
6. Viết tiêu đề (title) sạch sẽ, viết hoa chữ cái đầu, bỏ các từ thừa như "nhắc tôi", "lúc 16 giờ hôm nay", "gấp", nhưng giữ trọn vẹn ý nghĩa công việc.

CHỈ trả về một JSON object hợp lệ (không bọc markdown) đúng các trường:
{
  "rawTranscript": "câu người dùng nói nguyên văn",
  "type": "task" hoặc "event",
  "title": "Tiêu đề gọn gàng",
  "note": "",
  "dueDate": "YYYY-MM-DD hoặc chuỗi rỗng",
  "dueTime": "HH:mm hoặc chuỗi rỗng",
  "startDate": "YYYY-MM-DD",
  "endDate": "YYYY-MM-DD",
  "startTime": "HH:mm hoặc chuỗi rỗng",
  "endTime": "HH:mm hoặc chuỗi rỗng",
  "isAllDay": false,
  "priority": "urgent_important" | "important" | "urgent" | "later",
  "reminderMinutesBefore": null hoặc số phút (0, 10, 15, 30, 60)
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: systemPrompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    }
  );

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = errJson?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API báo lỗi: ${msg}`);
  }

  const data = await res.json();
  const textOut: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleanedJson = textOut
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let json: GeminiVoiceJson;
  try {
    json = JSON.parse(cleanedJson) as GeminiVoiceJson;
  } catch {
    throw new Error('Không đọc được kết quả JSON từ AI. Hãy thử nói lại rõ hơn.');
  }

  const rawTranscript = applyPersonalGlossary(
    (json.rawTranscript || json.title || '').trim(),
    glossary
  );
  const title = applyPersonalGlossary((json.title || rawTranscript || 'Công việc mới').trim(), glossary);
  const kind: 'task' | 'event' = json.type === 'event' ? 'event' : 'task';
  const validPriorities: PriorityLevel[] = ['urgent_important', 'important', 'urgent', 'later'];
  const priority: PriorityLevel = validPriorities.includes(json.priority as PriorityLevel)
    ? (json.priority as PriorityLevel)
    : 'important';

  const startDate =
    kind === 'event'
      ? json.startDate || json.dueDate || todayKey
      : json.dueDate ?? (priority === 'later' ? '' : todayKey);
  const endDate = kind === 'event' ? json.endDate || startDate : startDate;
  const startTime = kind === 'event' ? json.startTime || '' : json.dueTime || json.startTime || '';
  const endTime = kind === 'event' ? json.endTime || '' : '';

  const parsed: ParsedVoiceResult = {
    rawText: rawTranscript,
    kind,
    title,
    priority,
    color: EVENT_COLORS[4].hex,
    startDate,
    endDate,
    isAllDay: Boolean(json.isAllDay),
    startTime,
    endTime,
    reminderMinutesBefore:
      typeof json.reminderMinutesBefore === 'number' ? json.reminderMinutesBefore : null,
    hasExplicitDate: Boolean(startDate),
    hasExplicitTime: Boolean(startTime || json.isAllDay),
    hasExplicitPriority: true,
  };

  void now;
  return {
    parsed,
    rawTranscript,
    note: (json.note || '').trim(),
  };
}
