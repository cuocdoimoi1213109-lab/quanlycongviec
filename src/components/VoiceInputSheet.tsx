import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  Clock,
  Edit3,
  Flag,
  Keyboard,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  EVENT_COLORS,
  PRIORITY_CONFIG,
  PriorityLevel,
  REMINDER_OPTIONS,
  Task,
} from '../types';
import {
  ParsedVoiceResult,
  parseVietnameseVoiceInput,
} from '../utils/vietnameseVoiceParser';
import {
  addDays,
  formatShortDate,
  formatTimeDisplay,
  getTodayKey,
} from '../utils/dateUtils';
import { getLunarDate } from '../utils/vietnameseLunar';

interface VoiceInputSheetProps {
  isOpen: boolean;
  onClose: () => void;
  showLunar?: boolean;
  onSaveTask: (task: Omit<Task, 'id'>) => void;
  onSaveEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onOpenDetailedModal: (parsed: ParsedVoiceResult) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const SAMPLE_PROMPTS = [
  'Nhắc trả lời email lúc 16 giờ hôm nay gấp',
  'Ăn trưa với Minh từ 12 giờ đến 13 giờ thứ Sáu',
  'Đi chùa 8 giờ sáng rằm tháng này',
];

const PRIORITY_CYCLE: PriorityLevel[] = [
  'urgent_important',
  'important',
  'urgent',
  'later',
];

export const VoiceInputSheet: React.FC<VoiceInputSheetProps> = ({
  isOpen,
  onClose,
  showLunar = true,
  onSaveTask,
  onSaveEvent,
  onOpenDetailedModal,
}) => {
  const speechCtor = useMemo(() => getSpeechRecognitionCtor(), []);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [isListening, setIsListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual chip overrides on top of parsed output
  const [overrides, setOverrides] = useState<Partial<ParsedVoiceResult>>({});

  const combinedText = `${finalText}${finalText && interimText ? ' ' : ''}${interimText}`.trim();

  const parsed = useMemo<ParsedVoiceResult | null>(() => {
    if (!combinedText) return null;
    const base = parseVietnameseVoiceInput(combinedText);
    return { ...base, ...overrides };
  }, [combinedText, overrides]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setErrorMsg(null);
    if (!speechCtor) {
      setErrorMsg(
        'Trình duyệt này chưa hỗ trợ Web Speech API. Bạn có thể chạm vào ô bên dưới và dùng phím Micro trên bàn phím iOS/Android.'
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    try {
      const rec = new speechCtor();
      rec.lang = 'vi-VN';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onstart = () => {
        setIsListening(true);
        setErrorMsg(null);
      };

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalChunk += (finalChunk ? ' ' : '') + text.trim();
          } else {
            interimChunk += (interimChunk ? ' ' : '') + text.trim();
          }
        }
        if (finalChunk) {
          setFinalText((prev) => `${prev}${prev ? ' ' : ''}${finalChunk}`.trim());
          setOverrides({});
        }
        setInterimText(interimChunk);
      };

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg(
            'Bạn chưa cấp quyền Micro. Hãy cấp quyền hoặc gõ/dùng micro bàn phím vào ô Nhập nhanh thông minh bên dưới.'
          );
        } else if (event.error === 'no-speech') {
          setErrorMsg('Chưa nghe thấy giọng nói. Bấm "Nói lại" hoặc nhập trực tiếp bên dưới.');
        } else if (event.error === 'network') {
          setErrorMsg(
            'Không kết nối được dịch vụ nhận diện giọng nói. Bạn vẫn có thể gõ tự nhiên vào ô bên dưới.'
          );
        } else if (event.error !== 'aborted') {
          setErrorMsg('Không thể ghi âm lúc này. Hãy thử nói lại hoặc dùng ô Nhập nhanh bên dưới.');
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setErrorMsg('Không thể khởi động Micro. Bạn hãy dùng ô Nhập nhanh thông minh bên dưới.');
    }
  }, [speechCtor]);

  // Auto-start listening when sheet opens (if supported)
  useEffect(() => {
    if (isOpen) {
      setFinalText('');
      setInterimText('');
      setOverrides({});
      setErrorMsg(null);
      if (speechCtor) {
        startListening();
      } else {
        setErrorMsg(
          'Trình duyệt chưa hỗ trợ nhận diện giọng nói trực tiếp. Hãy dùng phím Micro trên bàn phím điện thoại vào ô bên dưới — hệ thống vẫn tự tách ngày, giờ và mức ưu tiên!'
        );
      }
    } else {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      setIsListening(false);
    }
  }, [isOpen, speechCtor, startListening]);

  if (!isOpen) return null;

  const handleRestart = () => {
    setFinalText('');
    setInterimText('');
    setOverrides({});
    startListening();
  };

  const handleUseSample = (sample: string) => {
    stopListening();
    setFinalText(sample);
    setInterimText('');
    setOverrides({});
    setErrorMsg(null);
  };

  const handleCycleKind = () => {
    if (!parsed) return;
    const nextKind = parsed.kind === 'task' ? 'event' : 'task';
    setOverrides((prev) => ({
      ...prev,
      kind: nextKind,
      startDate: parsed.startDate || getTodayKey(),
      endDate: parsed.endDate || parsed.startDate || getTodayKey(),
    }));
  };

  const handleCycleDate = () => {
    if (!parsed) return;
    const today = getTodayKey();
    const tomorrow = addDays(today, 1);
    const nextWeek = addDays(today, 7);
    let nextDate = today;
    if (parsed.startDate === today) nextDate = tomorrow;
    else if (parsed.startDate === tomorrow) nextDate = nextWeek;
    else nextDate = today;

    setOverrides((prev) => ({
      ...prev,
      startDate: nextDate,
      endDate: nextDate,
    }));
  };

  const handleToggleAllDay = () => {
    if (!parsed) return;
    setOverrides((prev) => ({
      ...prev,
      isAllDay: !parsed.isAllDay,
    }));
  };

  const handleCyclePriorityOrColor = () => {
    if (!parsed) return;
    if (parsed.kind === 'task') {
      const idx = PRIORITY_CYCLE.indexOf(parsed.priority);
      const next = PRIORITY_CYCLE[(idx + 1) % PRIORITY_CYCLE.length];
      setOverrides((prev) => ({ ...prev, priority: next }));
    } else {
      const idx = EVENT_COLORS.findIndex((c) => c.hex === parsed.color);
      const next = EVENT_COLORS[(idx + 1) % EVENT_COLORS.length].hex;
      setOverrides((prev) => ({ ...prev, color: next }));
    }
  };

  const handleCycleReminder = () => {
    if (!parsed) return;
    const values = REMINDER_OPTIONS.map((r) => r.value);
    const idx = values.indexOf(parsed.reminderMinutesBefore as (typeof values)[number]);
    const next = values[(idx + 1) % values.length];
    setOverrides((prev) => ({ ...prev, reminderMinutesBefore: next }));
  };

  const handleQuickSave = () => {
    if (!parsed || !parsed.title.trim()) return;
    stopListening();
    if (parsed.kind === 'task') {
      onSaveTask({
        title: parsed.title.trim(),
        note: '',
        priority: parsed.priority,
        dueDate: parsed.startDate,
        dueTime: parsed.isAllDay ? '' : parsed.startTime,
        isAllDay: parsed.isAllDay,
        completed: false,
        completedAt: null,
        reminderMinutesBefore: parsed.reminderMinutesBefore,
      });
    } else {
      const sDate = parsed.startDate || getTodayKey();
      const eDate = parsed.endDate && parsed.endDate >= sDate ? parsed.endDate : sDate;
      onSaveEvent({
        title: parsed.title.trim(),
        note: '',
        startDate: sDate,
        endDate: eDate,
        isAllDay: parsed.isAllDay || (!parsed.startTime && !parsed.endTime),
        startTime: parsed.isAllDay ? '' : parsed.startTime || '09:00',
        endTime: parsed.isAllDay ? '' : parsed.endTime || '10:00',
        color: parsed.color,
        reminderMinutesBefore: parsed.reminderMinutesBefore,
      });
    }
    onClose();
  };

  const handleOpenDetail = () => {
    if (!parsed) return;
    stopListening();
    onClose();
    onOpenDetailedModal(parsed);
  };

  const prioCfg = parsed ? PRIORITY_CONFIG[parsed.priority] : null;
  const lunarSuffix =
    showLunar && parsed?.startDate
      ? ` · ${getLunarDate(parsed.startDate).shortLabel} ÂL`
      : '';
  const dateChipText = parsed
    ? parsed.startDate
      ? parsed.endDate && parsed.endDate !== parsed.startDate
        ? `${formatShortDate(parsed.startDate)} → ${formatShortDate(parsed.endDate)}`
        : parsed.startDate === getTodayKey()
          ? `Hôm nay (${formatShortDate(parsed.startDate)}${lunarSuffix})`
          : `${formatShortDate(parsed.startDate)}${lunarSuffix}`
      : 'Chưa gắn ngày'
    : '';

  const timeChipText = parsed
    ? parsed.isAllDay
      ? 'Cả ngày'
      : parsed.startTime && parsed.endTime && parsed.kind === 'event'
        ? `${formatTimeDisplay(parsed.startTime)}–${formatTimeDisplay(parsed.endTime)}`
        : parsed.startTime
          ? formatTimeDisplay(parsed.startTime)
          : 'Không gắn giờ'
    : '';

  const reminderChipText =
    parsed?.reminderMinutesBefore === null || parsed?.reminderMinutesBefore === undefined
      ? 'Không nhắc'
      : parsed.reminderMinutesBefore === 0
        ? 'Nhắc đúng giờ'
        : parsed.reminderMinutesBefore >= 60 && parsed.reminderMinutesBefore % 60 === 0
          ? `Nhắc ${parsed.reminderMinutesBefore / 60} giờ`
          : `Nhắc ${parsed.reminderMinutesBefore} phút`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[4px]" onClick={onClose} />

      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[26px] max-h-[86vh] flex flex-col animate-sheet-up">
        {/* Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isListening
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                    : 'bg-blue-500/20 border-blue-400/35 text-blue-300'
                }`}
              >
                <Mic className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[0.96rem] font-semibold text-[#F5F5F7] leading-tight">
                  Nhập nhanh bằng Giọng nói
                </h3>
                <p className="text-[0.72rem] text-[#A1A1AA]">
                  {isListening
                    ? 'Đang nghe tiếng Việt...'
                    : 'Tự động nhận diện ngày, giờ, ưu tiên & nhắc nhở'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
          {/* Glowing Mic Visualizer & Controls */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <>
                  <span className="absolute w-20 h-20 rounded-full bg-blue-500/30 voice-ring" />
                  <span
                    className="absolute w-20 h-20 rounded-full bg-indigo-400/25 voice-ring"
                    style={{ animationDelay: '0.55s' }}
                  />
                </>
              )}
              <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center shadow-xl border transition active:scale-95 ${
                  isListening
                    ? 'bg-gradient-to-br from-rose-500 to-pink-600 border-rose-300/50 text-white shadow-rose-500/35'
                    : 'bg-gradient-to-br from-blue-500 to-indigo-600 border-blue-300/40 text-white shadow-blue-500/30'
                }`}
                aria-label={isListening ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
              >
                {isListening ? (
                  <Square className="w-6 h-6 fill-current" />
                ) : speechCtor ? (
                  <Mic className="w-7 h-7" />
                ) : (
                  <MicOff className="w-6 h-6 opacity-80" />
                )}
              </button>
            </div>

            {/* Sound wave bars & action pills */}
            <div className="mt-3 flex items-center gap-2.5">
              {isListening ? (
                <div className="flex items-center gap-1 h-5 px-2">
                  {[0, 0.15, 0.3, 0.1, 0.25].map((delay, i) => (
                    <span
                      key={i}
                      className="w-1 h-4 rounded-full bg-blue-400 voice-bar"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                  <span className="ml-1.5 text-[0.76rem] font-medium text-blue-200">
                    Đang nghe...
                  </span>
                </div>
              ) : (
                <span className="text-[0.75rem] text-[#A1A1AA]">
                  Chạm micro để nói hoặc gõ tự nhiên bên dưới
                </span>
              )}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              {isListening && (
                <button
                  type="button"
                  onClick={stopListening}
                  className="px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/18 border border-white/15 text-[0.75rem] font-medium text-[#F5F5F7] transition"
                >
                  Dừng / Xong
                </button>
              )}
              {(combinedText || !isListening) && speechCtor && (
                <button
                  type="button"
                  onClick={handleRestart}
                  className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-[0.75rem] text-[#A1A1AA] hover:text-white flex items-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Nói lại</span>
                </button>
              )}
            </div>
          </div>

          {/* Friendly Error / Fallback Banner */}
          {errorMsg && (
            <div className="rounded-2xl bg-amber-500/12 border border-amber-400/25 px-3 py-2.5 flex items-start gap-2 text-[0.75rem] text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Live Editable Transcript / Smart Text Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[0.72rem] text-[#A1A1AA]">
              <span className="flex items-center gap-1">
                <Keyboard className="w-3.5 h-3.5" />
                <span>Nội dung nhận diện (chạm để sửa nhanh)</span>
              </span>
              {combinedText && (
                <button
                  type="button"
                  onClick={() => {
                    setFinalText('');
                    setInterimText('');
                    setOverrides({});
                  }}
                  className="text-[#A1A1AA] hover:text-white transition"
                >
                  Xóa chữ
                </button>
              )}
            </div>
            <textarea
              ref={inputRef}
              rows={2}
              value={combinedText}
              onChange={(e) => {
                setFinalText(e.target.value);
                setInterimText('');
                setOverrides({});
              }}
              placeholder="Ví dụ: Nhắc gửi báo cáo lúc 16 giờ ngày mai quan trọng và gấp..."
              className="w-full rounded-2xl bg-white/8 border border-white/14 px-3.5 py-2.5 text-[0.9rem] text-[#F5F5F7] placeholder-[#A1A1AA]/70 focus:outline-none focus:border-blue-400/60 resize-none leading-relaxed"
            />
          </div>

          {/* Smart Preview Card + Interactive Chips */}
          {parsed && (
            <div className="rounded-2xl bg-white/6 border border-white/12 p-3.5 space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-blue-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Xem trước thông minh
                </span>
                <span className="text-[0.68rem] text-[#A1A1AA]">Chạm thẻ để đổi nhanh</span>
              </div>

              <div className="text-[0.96rem] font-semibold text-[#F5F5F7] leading-snug">
                {parsed.title}
              </div>

              {/* Interactive Chips */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {/* Kind chip */}
                <button
                  type="button"
                  onClick={handleCycleKind}
                  className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/16 border border-white/14 text-[0.72rem] font-medium text-[#F5F5F7] transition"
                >
                  {parsed.kind === 'task' ? '○ Công việc' : '| Sự kiện'}
                </button>

                {/* Date chip */}
                <button
                  type="button"
                  onClick={handleCycleDate}
                  className="px-2.5 py-1 rounded-xl bg-blue-500/18 hover:bg-blue-500/26 border border-blue-400/30 text-[0.72rem] font-medium text-blue-100 flex items-center gap-1 tabular-nums transition"
                >
                  <Calendar className="w-3 h-3" />
                  <span>{dateChipText}</span>
                </button>

                {/* Time chip */}
                <button
                  type="button"
                  onClick={handleToggleAllDay}
                  className="px-2.5 py-1 rounded-xl bg-indigo-500/18 hover:bg-indigo-500/26 border border-indigo-400/30 text-[0.72rem] font-medium text-indigo-100 flex items-center gap-1 tabular-nums transition"
                >
                  <Clock className="w-3 h-3" />
                  <span>{timeChipText}</span>
                </button>

                {/* Priority or Color chip */}
                {parsed.kind === 'task' && prioCfg ? (
                  <button
                    type="button"
                    onClick={handleCyclePriorityOrColor}
                    className="px-2.5 py-1 rounded-xl border text-[0.72rem] font-medium flex items-center gap-1 transition"
                    style={{
                      backgroundColor: prioCfg.bgTint,
                      borderColor: prioCfg.borderTint,
                      color: '#F5F5F7',
                    }}
                  >
                    <Flag className="w-3 h-3" style={{ color: prioCfg.color }} />
                    <span>{prioCfg.label}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCyclePriorityOrColor}
                    className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/16 border border-white/14 text-[0.72rem] font-medium text-[#F5F5F7] flex items-center gap-1.5 transition"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: parsed.color }}
                    />
                    <span>Màu sự kiện</span>
                  </button>
                )}

                {/* Reminder chip */}
                <button
                  type="button"
                  onClick={handleCycleReminder}
                  className="px-2.5 py-1 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-[0.72rem] font-medium text-[#E4E4E7] flex items-center gap-1 tabular-nums transition"
                >
                  <Bell className="w-3 h-3 text-amber-300" />
                  <span>{reminderChipText}</span>
                </button>
              </div>
            </div>
          )}

          {/* Sample Suggestions */}
          {!combinedText && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[0.7rem] text-[#A1A1AA]/85">Gợi ý câu nói mẫu (chạm để thử):</div>
              <div className="space-y-1.5">
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleUseSample(sample)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/[0.07] text-[0.75rem] text-[#A1A1AA] hover:text-[#F5F5F7] transition"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!parsed}
            onClick={handleOpenDetail}
            className="px-3.5 py-2.5 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/12 text-[0.8rem] font-medium text-[#F5F5F7] flex items-center gap-1.5 transition disabled:opacity-40"
          >
            <Edit3 className="w-4 h-4" />
            <span>Chỉnh sửa chi tiết</span>
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={handleQuickSave}
            className="flex-1 py-2.5 px-4 rounded-2xl bg-blue-500 hover:bg-blue-400 text-white text-[0.86rem] font-semibold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-1.5 transition disabled:opacity-40"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Lưu ngay</span>
          </button>
        </div>
      </div>
    </div>
  );
};
