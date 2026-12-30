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
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Square,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  CalendarEvent,
  EVENT_COLORS,
  GlossaryEntry,
  PRIORITY_CONFIG,
  PriorityLevel,
  REMINDER_OPTIONS,
  Task,
  VoiceModeId,
} from '../types';
import {
  ParsedVoiceResult,
  parseVietnameseVoiceInput,
  pickBestVietnameseAlternative,
} from '../utils/vietnameseVoiceParser';
import {
  getSupportedAudioMimeType,
  transcribeAndParseWithGemini,
} from '../utils/aiVoiceService';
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
  voiceMode: VoiceModeId;
  onChangeVoiceMode: (mode: VoiceModeId) => void;
  geminiApiKey: string;
  personalGlossary: GlossaryEntry[];
  onOpenApiKeySettings: () => void;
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
  maxAlternatives: number;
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
  'Đi chùa sáu giờ rưỡi sáng rằm tháng này',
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
  voiceMode,
  onChangeVoiceMode,
  geminiApiKey,
  personalGlossary,
  onOpenApiKeySettings,
  onSaveTask,
  onSaveEvent,
  onOpenDetailedModal,
}) => {
  const speechCtor = useMemo(() => getSpeechRecognitionCtor(), []);

  // Mode B (Web Speech API) refs & anti-duplicate state
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const lastProcessedResultIdxRef = useRef<number>(-1);
  const [committedText, setCommittedText] = useState('');
  const [liveInterimText, setLiveInterimText] = useState('');
  const [isListeningFast, setIsListeningFast] = useState(false);
  const [fastPaused, setFastPaused] = useState(false);

  // Mode A (AI MediaRecorder + Live Audio Meter + Playback) refs & state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const quietFramesRef = useRef<number>(0);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isRecordingAi, setIsRecordingAi] = useState(false);
  const [isProcessingAi, setIsProcessingAi] = useState(false);
  const [audioBars, setAudioBars] = useState<number[]>([0.2, 0.25, 0.2, 0.3, 0.2, 0.25, 0.2]);
  const [lowVolumeWarn, setLowVolumeWarn] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [aiParsedResult, setAiParsedResult] = useState<ParsedVoiceResult | null>(null);

  // Common UI state
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Partial<ParsedVoiceResult>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const combinedText = `${committedText}${committedText && liveInterimText ? ' ' : ''}${liveInterimText}`.trim();

  // Compute parsed preview: if AI returned a structured result AND user hasn't edited transcript, use AI result;
  // whenever user edits text manually, live re-parse immediately with vietnameseVoiceParser!
  const parsed = useMemo<ParsedVoiceResult | null>(() => {
    if (!combinedText) return null;
    if (aiParsedResult && aiParsedResult.rawText === combinedText) {
      return { ...aiParsedResult, ...overrides };
    }
    const base = parseVietnameseVoiceInput(combinedText, new Date(), personalGlossary);
    return { ...base, ...overrides };
  }, [combinedText, aiParsedResult, overrides, personalGlossary]);

  // --- Cleanup helpers ---
  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setAudioBars([0.2, 0.25, 0.2, 0.3, 0.2, 0.25, 0.2]);
    setLowVolumeWarn(false);
  }, []);

  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopFastRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListeningFast(false);
  }, []);

  const stopAllRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    setIsListeningFast(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    stopAudioMeter();
    stopMediaStream();
    setIsRecordingAi(false);
  }, [stopAudioMeter, stopMediaStream]);

  // --- Mode A: AI Recording with noise suppression + Live Audio Meter ---
  const startAiRecording = useCallback(async () => {
    setErrorMsg(null);
    setAiParsedResult(null);
    setOverrides({});

    if (!geminiApiKey.trim()) {
      setErrorMsg(
        'Chế độ Ghi âm AI cần khóa Gemini API miễn phí. Bấm "Nhập API Key" bên dưới hoặc chuyển sang chế độ Nhanh / Bàn phím.'
      );
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        'Trình duyệt chưa hỗ trợ thu âm trực tiếp (cần kết nối HTTPS). Hãy chuyển sang chế độ Bàn phím iPhone.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      // Setup real-time AudioContext + AnalyserNode meter
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        quietFramesRef.current = 0;

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const tickMeter = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);
          const bins = [1, 3, 5, 8, 11, 14, 18];
          const nextBars = bins.map((idx) =>
            Math.max(0.16, Math.min(1, (freqData[idx] || 0) / 170))
          );
          const avg = nextBars.reduce((a, b) => a + b, 0) / nextBars.length;
          if (avg < 0.2) {
            quietFramesRef.current += 1;
            if (quietFramesRef.current > 95) setLowVolumeWarn(true);
          } else {
            quietFramesRef.current = 0;
            setLowVolumeWarn(false);
          }
          setAudioBars(nextBars);
          meterRafRef.current = requestAnimationFrame(tickMeter);
        };
        meterRafRef.current = requestAnimationFrame(tickMeter);
      }

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopAudioMeter();
        stopMediaStream();
        setIsRecordingAi(false);

        const finalMime = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        if (blob.size < 300) {
          setErrorMsg('Đoạn ghi âm quá ngắn. Hãy bấm Micro và nói rõ hơn.');
          return;
        }

        // Create playback URL
        if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
        const url = URL.createObjectURL(blob);
        setRecordedAudioUrl(url);

        setIsProcessingAi(true);
        setErrorMsg(null);
        try {
          const result = await transcribeAndParseWithGemini(
            blob,
            geminiApiKey,
            personalGlossary
          );
          setCommittedText(result.rawTranscript);
          setLiveInterimText('');
          setAiParsedResult(result.parsed);
          setOverrides({});
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Lỗi xử lý âm thanh bằng AI. Bạn có thể nghe lại hoặc thử lại.'
          );
        } finally {
          setIsProcessingAi(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAi(true);
    } catch {
      stopAudioMeter();
      stopMediaStream();
      setIsRecordingAi(false);
      setErrorMsg(
        'Không thể truy cập Micro. Hãy cấp quyền Micro trong Safari hoặc chuyển sang chế độ Bàn phím iPhone.'
      );
    }
  }, [geminiApiKey, personalGlossary, recordedAudioUrl, stopAudioMeter, stopMediaStream]);

  const stopAiRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
  }, []);

  // --- Mode B: Fast Web Speech API (Safari iOS anti-duplicate fix + append on resume) ---
  const startFastListening = useCallback(
    (resetExisting = false) => {
      setErrorMsg(null);
      setFastPaused(false);
      setAiParsedResult(null);
      if (resetExisting) {
        setCommittedText('');
        setLiveInterimText('');
        setOverrides({});
      }

      if (!speechCtor) {
        setErrorMsg(
          'Trình duyệt này chưa hỗ trợ Web Speech API. Hãy chuyển sang chế độ "Bàn phím iPhone" hoặc "Ghi âm AI".'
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
        rec.maxAlternatives = 3;
        lastProcessedResultIdxRef.current = -1;

        rec.onstart = () => {
          setIsListeningFast(true);
          setFastPaused(false);
          setErrorMsg(null);
        };

        rec.onresult = (event: SpeechRecognitionEventLike) => {
          let newFinal = '';
          let newInterim = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const alts: string[] = [];
            for (let a = 0; a < res.length; a++) {
              if (res[a]?.transcript) alts.push(res[a].transcript.trim());
            }
            const best = pickBestVietnameseAlternative(alts);
            if (!best) continue;

            if (res.isFinal) {
              // Anti-duplicate guard for iOS Safari re-emitting already-finalized indices
              if (i > lastProcessedResultIdxRef.current) {
                lastProcessedResultIdxRef.current = i;
                newFinal += (newFinal ? ' ' : '') + best;
              }
            } else {
              newInterim += (newInterim ? ' ' : '') + best;
            }
          }

          if (newFinal) {
            setCommittedText((prev) => {
              const p = prev.trim();
              // Extra safety against Safari suffix duplication
              if (p.toLowerCase().endsWith(newFinal.toLowerCase())) return p;
              return `${p}${p ? ' ' : ''}${newFinal}`.trim();
            });
            setOverrides({});
          }
          setLiveInterimText(newInterim);
        };

        rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setIsListeningFast(false);
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setErrorMsg(
              'Bạn chưa cấp quyền Micro. Hãy cấp quyền hoặc chuyển sang chế độ "Bàn phím iPhone".'
            );
          } else if (event.error === 'no-speech') {
            setFastPaused(true);
          } else if (event.error !== 'aborted') {
            setErrorMsg(
              'Nhận diện nhanh gặp gián đoạn. Bấm Micro để nói tiếp hoặc chuyển sang chế độ Bàn phím iPhone.'
            );
          }
        };

        rec.onend = () => {
          setIsListeningFast(false);
          setLiveInterimText('');
          setFastPaused(true);
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        setIsListeningFast(false);
        setErrorMsg('Không thể khởi động Micro. Hãy thử chế độ Bàn phím iPhone.');
      }
    },
    [speechCtor]
  );

  // Reset state on open/close
  useEffect(() => {
    if (isOpen) {
      setCommittedText('');
      setLiveInterimText('');
      setAiParsedResult(null);
      setOverrides({});
      setErrorMsg(null);
      setFastPaused(false);
      if (voiceMode === 'keyboard') {
        window.setTimeout(() => textareaRef.current?.focus(), 180);
      }
    } else {
      stopAllRecording();
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
        setRecordedAudioUrl(null);
      }
      setIsPlayingAudio(false);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus textarea when switching to keyboard mode
  useEffect(() => {
    if (!isOpen) return;
    stopAllRecording();
    setErrorMsg(null);
    setFastPaused(false);
    if (voiceMode === 'keyboard') {
      window.setTimeout(() => textareaRef.current?.focus(), 120);
    }
  }, [voiceMode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const isAnyRecording = isRecordingAi || isListeningFast;

  const handleToggleAudioPlayback = () => {
    if (!recordedAudioUrl) return;
    if (isPlayingAudio && playbackAudioRef.current) {
      playbackAudioRef.current.pause();
      setIsPlayingAudio(false);
      return;
    }
    const audio = new Audio(recordedAudioUrl);
    playbackAudioRef.current = audio;
    audio.onended = () => setIsPlayingAudio(false);
    audio.play().then(() => setIsPlayingAudio(true)).catch(() => setIsPlayingAudio(false));
  };

  const handleRestart = () => {
    stopAllRecording();
    setCommittedText('');
    setLiveInterimText('');
    setAiParsedResult(null);
    setOverrides({});
    setErrorMsg(null);
    setFastPaused(false);
    if (voiceMode === 'ai') startAiRecording();
    else if (voiceMode === 'fast') startFastListening(true);
    else textareaRef.current?.focus();
  };

  const handleUseSample = (sample: string) => {
    stopAllRecording();
    setCommittedText(sample);
    setLiveInterimText('');
    setAiParsedResult(null);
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
    setOverrides((prev) => ({ ...prev, startDate: nextDate, endDate: nextDate }));
  };

  const handleToggleAllDay = () => {
    if (!parsed) return;
    setOverrides((prev) => ({ ...prev, isAllDay: !parsed.isAllDay }));
  };

  const handleCyclePriorityOrColor = () => {
    if (!parsed) return;
    if (parsed.kind === 'task') {
      const idx = PRIORITY_CYCLE.indexOf(parsed.priority);
      setOverrides((prev) => ({ ...prev, priority: PRIORITY_CYCLE[(idx + 1) % PRIORITY_CYCLE.length] }));
    } else {
      const idx = EVENT_COLORS.findIndex((c) => c.hex === parsed.color);
      setOverrides((prev) => ({ ...prev, color: EVENT_COLORS[(idx + 1) % EVENT_COLORS.length].hex }));
    }
  };

  const handleCycleReminder = () => {
    if (!parsed) return;
    const values = REMINDER_OPTIONS.map((r) => r.value);
    const idx = values.indexOf(parsed.reminderMinutesBefore as (typeof values)[number]);
    setOverrides((prev) => ({ ...prev, reminderMinutesBefore: values[(idx + 1) % values.length] }));
  };

  const handleQuickSave = () => {
    if (!parsed || !parsed.title.trim()) return;
    stopAllRecording();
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
    stopAllRecording();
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

      <div className="relative z-10 w-full max-w-[414px] glass-sheet safe-bottom-sheet rounded-t-[26px] max-h-[88vh] flex flex-col animate-sheet-up">
        {/* Header + 3-Mode Switcher */}
        <div className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isAnyRecording
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                    : 'bg-blue-500/20 border-blue-400/35 text-blue-300'
                }`}
              >
                <Mic className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[0.95rem] font-semibold text-[#F5F5F7] leading-tight">
                  Giọng nói Thông minh
                </h3>
                <p className="text-[0.7rem] text-[#A1A1AA]">
                  Luôn xem trước & chỉnh sửa trước khi lưu
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1AA] hover:text-white transition"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Voice Modes Bar */}
          <div className="grid grid-cols-3 gap-1 mt-3 p-1 rounded-xl bg-white/6 border border-white/8">
            <button
              type="button"
              onClick={() => onChangeVoiceMode('ai')}
              className={`py-1.5 px-1 rounded-lg text-[0.72rem] font-medium flex items-center justify-center gap-1 transition ${
                voiceMode === 'ai'
                  ? 'bg-blue-500/30 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>AI Chuẩn</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceMode('fast')}
              className={`py-1.5 px-1 rounded-lg text-[0.72rem] font-medium flex items-center justify-center gap-1 transition ${
                voiceMode === 'fast'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-blue-300" />
              <span>Nhanh</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceMode('keyboard')}
              className={`py-1.5 px-1 rounded-lg text-[0.72rem] font-medium flex items-center justify-center gap-1 transition ${
                voiceMode === 'keyboard'
                  ? 'bg-white/18 text-white shadow-sm'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5 text-emerald-300" />
              <span>Bàn phím</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-4 py-3.5 space-y-3.5 no-scrollbar">
          {/* Mode A or B: Mic Visualizer */}
          {voiceMode !== 'keyboard' && (
            <div className="flex flex-col items-center justify-center py-1.5">
              <div className="relative flex items-center justify-center">
                {isAnyRecording && (
                  <>
                    <span className="absolute w-20 h-20 rounded-full bg-rose-500/28 voice-ring" />
                    <span
                      className="absolute w-20 h-20 rounded-full bg-blue-400/22 voice-ring"
                      style={{ animationDelay: '0.55s' }}
                    />
                  </>
                )}
                <button
                  type="button"
                  disabled={isProcessingAi}
                  onClick={() => {
                    if (voiceMode === 'ai') {
                      if (isRecordingAi) stopAiRecording();
                      else startAiRecording();
                    } else {
                      if (isListeningFast) stopFastRecognition();
                      else startFastListening(false);
                    }
                  }}
                  className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center shadow-xl border transition active:scale-95 disabled:opacity-60 ${
                    isAnyRecording
                      ? 'bg-gradient-to-br from-rose-500 to-pink-600 border-rose-300/50 text-white shadow-rose-500/35'
                      : 'bg-gradient-to-br from-blue-500 to-indigo-600 border-blue-300/40 text-white shadow-blue-500/30'
                  }`}
                  aria-label={isAnyRecording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
                >
                  {isProcessingAi ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : isAnyRecording ? (
                    <Square className="w-6 h-6 fill-current" />
                  ) : voiceMode === 'fast' && !speechCtor ? (
                    <MicOff className="w-6 h-6 opacity-80" />
                  ) : (
                    <Mic className="w-7 h-7" />
                  )}
                </button>
              </div>

              {/* Live Audio Meter (Mode A) or Status (Mode B) */}
              <div className="mt-3 flex flex-col items-center gap-1">
                {voiceMode === 'ai' && isRecordingAi ? (
                  <>
                    <div className="flex items-end gap-1.5 h-6">
                      {audioBars.map((level, i) => (
                        <span
                          key={i}
                          className="w-1.5 rounded-full bg-gradient-to-t from-blue-400 to-cyan-300 transition-all duration-75"
                          style={{ height: `${Math.round(level * 24)}px` }}
                        />
                      ))}
                    </div>
                    <span className="text-[0.74rem] text-blue-200 font-medium">
                      {lowVolumeWarn
                        ? 'Chưa nghe rõ tiếng, hãy đưa máy gần hơn...'
                        : 'Đang thu âm lọc ồn... Bấm nút đỏ khi nói xong'}
                    </span>
                  </>
                ) : isProcessingAi ? (
                  <span className="text-[0.76rem] text-amber-200 font-medium">
                    Gemini 2.5 Flash đang phân tích giọng nói tiếng Việt...
                  </span>
                ) : voiceMode === 'fast' && isListeningFast ? (
                  <span className="text-[0.76rem] text-blue-200 font-medium">
                    Đang nghe trực tiếp (vi-VN)...
                  </span>
                ) : voiceMode === 'fast' && fastPaused && combinedText ? (
                  <span className="text-[0.74rem] text-amber-200">
                    Đã tạm dừng — bấm Micro để nói tiếp (nối thêm vào câu)
                  </span>
                ) : (
                  <span className="text-[0.74rem] text-[#A1A1AA] text-center">
                    {voiceMode === 'ai'
                      ? 'Thu âm giọng Bắc–Trung–Nam siêu chuẩn qua Gemini 2.5 Flash'
                      : 'Chạm Micro để nói ngay không cần API Key'}
                  </span>
                )}
              </div>

              {/* Audio Playback (Mode A) & Quick Controls */}
              <div className="mt-2 flex items-center gap-2">
                {voiceMode === 'ai' && recordedAudioUrl && !isRecordingAi && (
                  <button
                    type="button"
                    onClick={handleToggleAudioPlayback}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/12 text-[0.74rem] text-[#F5F5F7] flex items-center gap-1.5 transition"
                  >
                    {isPlayingAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlayingAudio ? 'Đang phát' : 'Nghe lại'}</span>
                  </button>
                )}
                {voiceMode === 'ai' && !geminiApiKey.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenApiKeySettings();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-500/22 hover:bg-blue-500/32 border border-blue-400/40 text-[0.74rem] font-medium text-blue-100 flex items-center gap-1.5 transition"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Nhập Gemini API Key</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mode C: iOS Keyboard Dictation Helper */}
          {voiceMode === 'keyboard' && (
            <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/25 px-3 py-2.5 flex items-start gap-2 text-[0.76rem] text-emerald-100">
              <Volume2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              <span>
                Bấm biểu tượng <strong>Micro ở góc dưới bàn phím iPhone</strong> để đọc cực chuẩn — ngày, giờ và mức ưu tiên sẽ tự tách ngay bên dưới.
              </span>
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="rounded-2xl bg-amber-500/12 border border-amber-400/25 px-3 py-2.5 flex items-start gap-2 text-[0.74rem] text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Editable Live Transcript (always 16px to prevent iOS Safari auto-zoom) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[0.72rem] text-[#A1A1AA]">
              <span>Văn bản nhận diện (chạm sửa trực tiếp từng chữ)</span>
              {combinedText && (
                <button
                  type="button"
                  onClick={() => {
                    setCommittedText('');
                    setLiveInterimText('');
                    setAiParsedResult(null);
                    setOverrides({});
                  }}
                  className="text-[#A1A1AA] hover:text-white transition"
                >
                  Xóa chữ
                </button>
              )}
            </div>
            <textarea
              ref={textareaRef}
              rows={2}
              value={combinedText}
              onChange={(e) => {
                setCommittedText(e.target.value);
                setLiveInterimText('');
                setAiParsedResult(null);
                setOverrides({});
              }}
              placeholder="VD: Nhắc gửi báo cáo sáu giờ rưỡi tối ngày mai quan trọng và gấp..."
              className="w-full rounded-2xl bg-white/8 border border-white/14 px-3.5 py-2.5 text-[16px] text-[#F5F5F7] placeholder-[#A1A1AA]/65 focus:outline-none focus:border-blue-400/60 resize-none leading-relaxed"
            />
          </div>

          {/* Smart Preview Card + Editable Chips */}
          {parsed && (
            <div className="rounded-2xl bg-white/6 border border-white/12 p-3.5 space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-blue-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {aiParsedResult ? 'Phân tích bởi Gemini AI' : 'Xem trước thông minh'}
                </span>
                <span className="text-[0.68rem] text-[#A1A1AA]">Chạm thẻ để đổi nhanh</span>
              </div>

              <div className="text-[0.95rem] font-semibold text-[#F5F5F7] leading-snug">
                {parsed.title}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={handleCycleKind}
                  className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/16 border border-white/14 text-[0.72rem] font-medium text-[#F5F5F7] transition"
                >
                  {parsed.kind === 'task' ? '○ Công việc' : '| Sự kiện'}
                </button>

                <button
                  type="button"
                  onClick={handleCycleDate}
                  className="px-2.5 py-1 rounded-xl bg-blue-500/18 hover:bg-blue-500/26 border border-blue-400/30 text-[0.72rem] font-medium text-blue-100 flex items-center gap-1 tabular-nums transition"
                >
                  <Calendar className="w-3 h-3" />
                  <span>{dateChipText}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleAllDay}
                  className="px-2.5 py-1 rounded-xl bg-indigo-500/18 hover:bg-indigo-500/26 border border-indigo-400/30 text-[0.72rem] font-medium text-indigo-100 flex items-center gap-1 tabular-nums transition"
                >
                  <Clock className="w-3 h-3" />
                  <span>{timeChipText}</span>
                </button>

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
            <div className="space-y-1.5">
              <div className="text-[0.7rem] text-[#A1A1AA]/85">Gợi ý câu mẫu (chạm để thử):</div>
              <div className="space-y-1.5">
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleUseSample(sample)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/[0.07] text-[0.74rem] text-[#A1A1AA] hover:text-[#F5F5F7] transition"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Thumb-Zone Actions (Nói lại · Sửa chi tiết · Xác nhận & Lưu) */}
        <div className="px-4 py-3 border-t border-white/10 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRestart}
            className="min-h-[44px] px-3 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/10 text-[0.76rem] font-medium text-[#A1A1AA] hover:text-white flex items-center gap-1 transition shrink-0"
            title="Nói lại"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Nói lại</span>
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={handleOpenDetail}
            className="min-h-[44px] px-3 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/12 text-[0.76rem] font-medium text-[#F5F5F7] flex items-center gap-1 transition disabled:opacity-40 shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Chi tiết</span>
          </button>
          <button
            type="button"
            disabled={!parsed || isProcessingAi}
            onClick={handleQuickSave}
            className="flex-1 min-h-[44px] px-3 rounded-2xl bg-blue-500 hover:bg-blue-400 text-white text-[0.84rem] font-semibold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-1.5 transition disabled:opacity-40"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Xác nhận & Lưu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
