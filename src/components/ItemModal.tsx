import React, { useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Check, Clock, Mic, Square, Trash2, X } from 'lucide-react';
import {
  CalendarEvent,
  EVENT_COLORS,
  PRIORITY_CONFIG,
  PriorityLevel,
  REMINDER_OPTIONS,
  Task,
} from '../types';
import { addDays, getTodayKey } from '../utils/dateUtils';
import {
  ParsedVoiceResult,
  parseVietnameseVoiceInput,
} from '../utils/vietnameseVoiceParser';

interface ItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDate: string;
  defaultMode?: 'task' | 'event';
  editingTask?: Task | null;
  editingEvent?: CalendarEvent | null;
  voicePrefill?: ParsedVoiceResult | null;
  onSaveTask: (taskData: Omit<Task, 'id'>, existingId?: string) => void;
  onDeleteTask: (taskId: string) => void;
  onSaveEvent: (eventData: Omit<CalendarEvent, 'id'>, existingId?: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onConvertTaskToEvent?: (taskId: string, eventData: Omit<CalendarEvent, 'id'>) => void;
  onConvertEventToTask?: (eventId: string, taskData: Omit<Task, 'id'>) => void;
}

const PRIORITIES: PriorityLevel[] = ['urgent_important', 'important', 'urgent', 'later'];

export const ItemModal: React.FC<ItemModalProps> = ({
  isOpen,
  onClose,
  defaultDate,
  defaultMode = 'task',
  editingTask,
  editingEvent,
  voicePrefill,
  onSaveTask,
  onDeleteTask,
  onSaveEvent,
  onDeleteEvent,
  onConvertTaskToEvent,
  onConvertEventToTask,
}) => {
  const isEditing = Boolean(editingTask || editingEvent);
  const [mode, setMode] = useState<'task' | 'event'>(defaultMode);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isVoiceFilling, setIsVoiceFilling] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const recRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  // Common fields
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [isAllDay, setIsAllDay] = useState(false);
  const [reminder, setReminder] = useState<number | null>(null);

  // Task fields
  const [priority, setPriority] = useState<PriorityLevel>('important');
  const [dueDate, setDueDate] = useState(defaultDate);
  const [dueTime, setDueTime] = useState('');

  // Event fields
  const [color, setColor] = useState<string>(EVENT_COLORS[4].hex);
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');

  const applyParsedToForm = (p: ParsedVoiceResult) => {
    if (!isEditing) {
      setMode(p.kind);
    }
    setTitle(p.title);
    if (p.hasExplicitPriority || p.kind === 'task') {
      setPriority(p.priority);
    }
    setColor(p.color);
    setIsAllDay(p.isAllDay);
    if (p.kind === 'task') {
      setDueDate(p.startDate);
      setDueTime(p.isAllDay ? '' : p.startTime);
    } else {
      const sDate = p.startDate || defaultDate;
      setStartDate(sDate);
      setEndDate(p.endDate && p.endDate >= sDate ? p.endDate : sDate);
      setStartTime(p.isAllDay ? '09:00' : p.startTime || '09:00');
      setEndTime(p.isAllDay ? '10:00' : p.endTime || '10:00');
    }
    if (p.reminderMinutesBefore !== null) {
      setReminder(p.reminderMinutesBefore);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // Ignore
        }
        recRef.current = null;
      }
      setIsVoiceFilling(false);
      setVoiceHint(null);
      return;
    }
    setConfirmDelete(false);
    setVoiceHint(null);

    if (editingTask) {
      setMode('task');
      setTitle(editingTask.title);
      setNote(editingTask.note || '');
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate || '');
      setDueTime(editingTask.dueTime || '');
      setIsAllDay(editingTask.isAllDay);
      setReminder(editingTask.reminderMinutesBefore);
    } else if (editingEvent) {
      setMode('event');
      setTitle(editingEvent.title);
      setNote(editingEvent.note || '');
      setColor(editingEvent.color);
      setStartDate(editingEvent.startDate);
      setEndDate(editingEvent.endDate);
      setStartTime(editingEvent.startTime || '09:00');
      setEndTime(editingEvent.endTime || '10:00');
      setIsAllDay(editingEvent.isAllDay);
      setReminder(editingEvent.reminderMinutesBefore);
    } else if (voicePrefill) {
      setNote('');
      setReminder(voicePrefill.reminderMinutesBefore);
      applyParsedToForm(voicePrefill);
    } else {
      setMode(defaultMode);
      setTitle('');
      setNote('');
      setPriority('important');
      setDueDate(defaultDate);
      setDueTime('');
      setColor(EVENT_COLORS[4].hex);
      setStartDate(defaultDate);
      setEndDate(defaultDate);
      setStartTime('09:00');
      setEndTime('10:00');
      setIsAllDay(false);
      setReminder(null);
    }
  }, [isOpen, editingTask, editingEvent, voicePrefill, defaultDate, defaultMode]);

  const handleInlineVoiceToggle = () => {
    if (isVoiceFilling && recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // Ignore
      }
      setIsVoiceFilling(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onstart: (() => void) | null;
        onend: (() => void) | null;
        onerror: (() => void) | null;
        onresult: ((ev: { results: { length: number; [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onstart: (() => void) | null;
        onend: (() => void) | null;
        onerror: (() => void) | null;
        onresult: ((ev: { results: { length: number; [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceHint('Trình duyệt chưa hỗ trợ Micro trực tiếp — hãy dùng micro bàn phím.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'vi-VN';
      rec.interimResults = false;
      rec.onstart = () => {
        setIsVoiceFilling(true);
        setVoiceHint('Đang nghe... Nói tiêu đề kèm ngày, giờ hoặc mức ưu tiên');
      };
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          const parsed = parseVietnameseVoiceInput(transcript);
          applyParsedToForm(parsed);
          setVoiceHint(`Đã điền tự động từ: “${transcript.trim()}”`);
        }
      };
      rec.onerror = () => {
        setIsVoiceFilling(false);
        setVoiceHint('Không nhận được giọng nói. Bạn có thể thử lại hoặc nhập tay.');
      };
      rec.onend = () => {
        setIsVoiceFilling(false);
      };
      recRef.current = rec;
      rec.start();
    } catch {
      setIsVoiceFilling(false);
      setVoiceHint('Không thể khởi động Micro.');
    }
  };

  if (!isOpen) return null;

  const todayKey = getTodayKey();
  const tomorrowKey = addDays(todayKey, 1);
  const nextWeekKey = addDays(todayKey, 7);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    if (mode === 'task') {
      const payload: Omit<Task, 'id'> = {
        title: trimmed,
        note: note.trim(),
        priority,
        dueDate,
        dueTime: isAllDay ? '' : dueTime,
        isAllDay,
        completed: editingTask ? editingTask.completed : false,
        completedAt: editingTask ? editingTask.completedAt : null,
        reminderMinutesBefore: reminder,
      };
      if (editingEvent && onConvertEventToTask) {
        onConvertEventToTask(editingEvent.id, payload);
      } else {
        onSaveTask(payload, editingTask?.id);
      }
    } else {
      const safeStart = startDate || dueDate || getTodayKey();
      const safeEnd = endDate && endDate >= safeStart ? endDate : safeStart;
      const payload: Omit<CalendarEvent, 'id'> = {
        title: trimmed,
        note: note.trim(),
        startDate: safeStart,
        endDate: safeEnd,
        isAllDay,
        startTime: isAllDay ? '' : startTime,
        endTime: isAllDay ? '' : endTime,
        color,
        reminderMinutesBefore: reminder,
      };
      if (editingTask && onConvertTaskToEvent) {
        onConvertTaskToEvent(editingTask.id, payload);
      } else {
        onSaveEvent(payload, editingEvent?.id);
      }
    }
    onClose();
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (editingTask) onDeleteTask(editingTask.id);
    if (editingEvent) onDeleteEvent(editingEvent.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[3px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[24px] max-h-[86vh] flex flex-col animate-sheet-up"
      >
        {/* Header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[1rem] font-semibold text-[#F5F5F7]">
              {isEditing
                ? mode === 'task'
                  ? 'Chỉnh sửa công việc'
                  : 'Chỉnh sửa sự kiện'
                : 'Thêm mới'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode toggle (available both when creating and editing to convert Task <-> Event) */}
          <div className="grid grid-cols-2 gap-1.5 mt-3 p-1 rounded-xl bg-white/6 border border-white/8">
            <button
              type="button"
              onClick={() => setMode('task')}
              className={`py-1.5 rounded-lg text-[0.8rem] font-medium transition ${
                mode === 'task'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              ○ Công việc
            </button>
            <button
              type="button"
              onClick={() => setMode('event')}
              className={`py-1.5 rounded-lg text-[0.8rem] font-medium transition ${
                mode === 'event'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              | Sự kiện
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
          {/* Title + Inline Voice Fill Mic */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={mode === 'task' ? 'Tên công việc cần làm...' : 'Tên sự kiện...'}
                className="flex-1 rounded-2xl bg-white/8 border border-white/14 px-3.5 py-3 text-[0.95rem] font-medium text-[#F5F5F7] placeholder-[#A1A1AA] focus:outline-none focus:border-blue-400/60"
              />
              <button
                type="button"
                onClick={handleInlineVoiceToggle}
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition shrink-0 ${
                  isVoiceFilling
                    ? 'bg-rose-500/25 border-rose-400/50 text-rose-200 animate-pulse'
                    : 'bg-white/8 hover:bg-white/14 border-white/14 text-blue-300'
                }`}
                title="Đọc giọng nói để điền nhanh toàn bộ form"
                aria-label="Nhập giọng nói vào form"
              >
                {isVoiceFilling ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>
            </div>
            {voiceHint && (
              <p className="text-[0.72rem] text-blue-200/90 px-1">{voiceHint}</p>
            )}
          </div>

          {mode === 'task' ? (
            <>
              {/* Priority selector */}
              <div className="space-y-1.5">
                <label className="text-[0.76rem] font-medium text-[#A1A1AA] block">
                  Mức độ ưu tiên
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PRIORITIES.map((p) => {
                    const cfg = PRIORITY_CONFIG[p];
                    const selected = priority === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className="px-3 py-2 rounded-xl border text-left text-[0.78rem] font-medium flex items-center gap-2 transition"
                        style={{
                          backgroundColor: selected ? cfg.bgTint : 'rgba(255,255,255,0.04)',
                          borderColor: selected ? cfg.color : 'rgba(255,255,255,0.1)',
                          color: selected ? '#F5F5F7' : '#A1A1AA',
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cfg.color }}
                        />
                        <span className="truncate">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick date chips + calendar picker */}
              <div className="space-y-2">
                <label className="text-[0.76rem] font-medium text-[#A1A1AA] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Ngày thực hiện</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Hôm nay', value: todayKey },
                    { label: 'Ngày mai', value: tomorrowKey },
                    { label: 'Tuần sau', value: nextWeekKey },
                    { label: 'Để sau', value: '' },
                  ].map((chip) => {
                    const active = dueDate === chip.value;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setDueDate(chip.value)}
                        className={`px-2.5 py-1.5 rounded-xl text-[0.74rem] font-medium border transition ${
                          active
                            ? 'bg-blue-500/25 border-blue-400/50 text-white'
                            : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl bg-white/6 border border-white/12 px-3 py-2 text-[0.82rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                />
              </div>

              {/* All-day & Time */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.8rem] text-[#F5F5F7] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    Cả ngày
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAllDay((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition ${
                      isAllDay ? 'bg-blue-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        isAllDay ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {!isAllDay && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-[0.76rem] text-[#A1A1AA]">Giờ cụ thể (tùy chọn)</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={dueTime}
                        onChange={(e) => setDueTime(e.target.value)}
                        className="rounded-xl bg-white/8 border border-white/12 px-2.5 py-1.5 text-[0.82rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                      />
                      {dueTime && (
                        <button
                          type="button"
                          onClick={() => setDueTime('')}
                          className="text-[0.7rem] text-[#A1A1AA] hover:text-white px-1.5"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Event color */}
              <div className="space-y-1.5">
                <label className="text-[0.76rem] font-medium text-[#A1A1AA] block">
                  Màu danh mục
                </label>
                <div className="flex items-center gap-2.5">
                  {EVENT_COLORS.map((c) => {
                    const selected = color === c.hex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setColor(c.hex)}
                        title={c.name}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                          selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0E111A]' : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {selected && <Check className="w-4 h-4 text-[#0B0F19] stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Start / End Dates */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[0.72rem] text-[#A1A1AA] block">Ngày bắt đầu</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartDate(val);
                      if (endDate < val) setEndDate(val);
                    }}
                    className="w-full rounded-xl bg-white/6 border border-white/12 px-2.5 py-2 text-[0.8rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[0.72rem] text-[#A1A1AA] block">Ngày kết thúc</label>
                  <input
                    type="date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl bg-white/6 border border-white/12 px-2.5 py-2 text-[0.8rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                  />
                </div>
              </div>

              {/* All-day & Start/End Times */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[0.8rem] text-[#F5F5F7] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    Cả ngày
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAllDay((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition ${
                      isAllDay ? 'bg-blue-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        isAllDay ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {!isAllDay && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1">
                      <span className="text-[0.7rem] text-[#A1A1AA] block">Bắt đầu</span>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full rounded-xl bg-white/8 border border-white/12 px-2.5 py-1.5 text-[0.82rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[0.7rem] text-[#A1A1AA] block">Kết thúc</span>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full rounded-xl bg-white/8 border border-white/12 px-2.5 py-1.5 text-[0.82rem] text-[#F5F5F7] tabular-nums focus:outline-none focus:border-blue-400/60"
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Reminder */}
          <div className="space-y-1.5">
            <label className="text-[0.76rem] font-medium text-[#A1A1AA] flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              <span>Nhắc nhở</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_OPTIONS.map((opt) => {
                const selected = reminder === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => setReminder(opt.value)}
                    className={`px-2.5 py-1.5 rounded-xl text-[0.72rem] font-medium border transition ${
                      selected
                        ? 'bg-blue-500/25 border-blue-400/50 text-white'
                        : 'bg-white/5 border-white/10 text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label className="text-[0.76rem] font-medium text-[#A1A1AA] block">Ghi chú</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Thêm chi tiết, địa điểm hoặc đường dẫn..."
              className="w-full rounded-2xl bg-white/6 border border-white/12 px-3 py-2 text-[0.82rem] text-[#F5F5F7] placeholder-[#A1A1AA] focus:outline-none focus:border-blue-400/60 resize-none"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2 shrink-0">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              className={`px-3.5 py-2.5 rounded-2xl text-[0.82rem] font-medium flex items-center gap-1.5 border transition ${
                confirmDelete
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-rose-500/15 border-rose-400/30 text-rose-200 hover:bg-rose-500/25'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>{confirmDelete ? 'Xác nhận xóa?' : 'Xóa'}</span>
            </button>
          )}
          <button
            type="submit"
            className="flex-1 py-2.5 px-4 rounded-2xl bg-blue-500 hover:bg-blue-400 text-white text-[0.88rem] font-semibold shadow-lg shadow-blue-500/25 transition"
          >
            {isEditing ? 'Lưu thay đổi' : mode === 'task' ? 'Tạo công việc' : 'Tạo sự kiện'}
          </button>
        </div>
      </form>
    </div>
  );
};
