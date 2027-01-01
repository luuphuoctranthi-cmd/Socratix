import { useCallback, useEffect, useRef, useState } from 'react';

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
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const AUTO_SPEAK_STORAGE_KEY = 'socratix_auto_speak_v1';
const MAX_AUDIO_CACHE = 20;

// Tiny 44-byte silent WAV data URI used to unlock iOS Safari HTMLAudioElement on a direct tap
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Convert Grade 5 Vietnamese math expressions into smooth, natural spoken Vietnamese.
 */
export function formatVietnameseMathForSpeech(rawText: string): string {
  return rawText
    .replace(/[*_`#>]/g, '')
    .replace(/Cô\s*\/\s*Thầy|Thầy\s*\/\s*Cô/g, 'Cô')
    .replace(/cô\s*\/\s*thầy|thầy\s*\/\s*cô/gi, 'cô')
    .replace(/\bkm\s*\/\s*giờ\b/gi, ' ki-lô-mét trên giờ')
    .replace(/\bkm\s*\/\s*h\b/gi, ' ki-lô-mét trên giờ')
    .replace(/\bm\s*\/\s*giây\b/gi, ' mét trên giây')
    .replace(/\bm\s*\/\s*s\b/gi, ' mét trên giây')
    .replace(/\bm\s*\/\s*phút\b/gi, ' mét trên phút')
    .replace(/\bkm²/gi, ' ki-lô-mét vuông')
    .replace(/\bm²/gi, ' mét vuông')
    .replace(/\bdm²/gi, ' đề-xi-mét vuông')
    .replace(/\bcm²/gi, ' xăng-ti-mét vuông')
    .replace(/\bmm²/gi, ' mi-li-mét vuông')
    .replace(/\bm³/gi, ' mét khối')
    .replace(/\bdm³/gi, ' đề-xi-mét khối')
    .replace(/\bcm³/gi, ' xăng-ti-mét khối')
    .replace(/(\d)\s*cm\b/gi, '$1 xăng-ti-mét')
    .replace(/(\d)\s*dm\b/gi, '$1 đề-xi-mét')
    .replace(/(\d)\s*km\b/gi, '$1 ki-lô-mét')
    .replace(/(\d)\s*mm\b/gi, '$1 mi-li-mét')
    .replace(/(\d)\s*m\b/gi, '$1 mét')
    .replace(/([\d)])\s*:\s*(\d)/g, '$1 chia $2')
    .replace(/([a-zA-ZÀ-ỹ])\s*\/\s*([a-zA-ZÀ-ỹ])/g, '$1, $2')
    .replace(/×/g, ' nhân ')
    .replace(/÷/g, ' chia ')
    .replace(/≈/g, ' xấp xỉ ')
    .replace(/≤/g, ' bé hơn hoặc bằng ')
    .replace(/≥/g, ' lớn hơn hoặc bằng ')
    .replace(/=/g, ' bằng ')
    .replace(/π/g, ' pi ')
    .replace(/%/g, ' phần trăm')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function isEmbeddedOrRestrictedWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // In-app browsers (Zalo, Facebook, Messenger, Instagram, Line) break Web Speech API on iOS/Android
  if (/Zalo|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua)) return true;
  // Cross-origin preview iframes frequently restrict webkitSpeechRecognition
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  return false;
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
}

function pickBestVietnameseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
  if (viVoices.length === 0) return null;

  const preferred =
    viVoices.find((v) => /linh|hoaimy|google|mai|an/i.test(v.name)) || viVoices[0];
  return preferred || null;
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binaryStr = window.atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

interface UseVietnameseVoiceOptions {
  onTranscriptUpdate: (fullText: string) => void;
  getCurrentInput: () => string;
}

export function useVietnameseVoice({
  onTranscriptUpdate,
  getCurrentInput,
}: UseVietnameseVoiceOptions) {
  const [autoSpeak, setAutoSpeakState] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(AUTO_SPEAK_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [isListening, setIsListening] = useState(false);
  const [listeningMode, setListeningMode] = useState<'live' | 'recorder' | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isLoadingSpeech, setIsLoadingSpeech] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageKey, setSpeakingMessageKey] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const baseTextRef = useRef<string>('');
  const gotAnyResultRef = useRef<boolean>(false);
  const manualStopRef = useRef<boolean>(false);
  const preferRecorderRef = useRef<boolean>(false);
  const startWatchdogRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscriptUpdate);
  const getCurrentInputRef = useRef(getCurrentInput);

  // Persistent HTMLAudioElement for smooth Gemini TTS playback (iOS Safari compatible)
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speechRequestIdRef = useRef(0);
  const audioPrimedRef = useRef(false);

  useEffect(() => {
    onTranscriptRef.current = onTranscriptUpdate;
  }, [onTranscriptUpdate]);

  useEffect(() => {
    getCurrentInputRef.current = getCurrentInput;
  }, [getCurrentInput]);

  const browserTtsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const ttsSupported = typeof window !== 'undefined' && typeof Audio !== 'undefined';
  const nativeSttSupported = Boolean(getSpeechRecognitionCtor());
  const recorderSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  const sttSupported = nativeSttSupported || recorderSupported;

  // Preload fallback browser voices if needed
  useEffect(() => {
    if (!browserTtsSupported) return;
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [browserTtsSupported]);

  const getOrCreateAudioEl = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!audioElRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      audioElRef.current = el;
    }
    return audioElRef.current;
  }, []);

  const stopSpeaking = useCallback(() => {
    speechRequestIdRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
      } catch {
        // Ignore audio stop errors
      }
    }
    if (browserTtsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }
    setIsLoadingSpeech(false);
    setIsSpeaking(false);
    setSpeakingMessageKey(null);
  }, [browserTtsSupported]);

  const setAutoSpeak = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setAutoSpeakState((prev) => {
        const value = typeof next === 'function' ? next(prev) : next;
        try {
          window.localStorage.setItem(AUTO_SPEAK_STORAGE_KEY, String(value));
        } catch {
          // Ignore storage errors
        }
        if (!value) {
          stopSpeaking();
        }
        return value;
      });
    },
    [stopSpeaking]
  );

  // Unlock iOS Safari audio playback on a direct user click/tap (NEVER call when opening mic!)
  const primeSpeech = useCallback(() => {
    if (audioPrimedRef.current) return;
    const el = getOrCreateAudioEl();
    if (!el) return;
    try {
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 0.01;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            el.pause();
            el.currentTime = 0;
            el.volume = 1;
            audioPrimedRef.current = true;
          })
          .catch(() => {
            el.volume = 1;
          });
      } else {
        el.volume = 1;
        audioPrimedRef.current = true;
      }
    } catch {
      el.volume = 1;
    }
  }, [getOrCreateAudioEl]);

  const speakWithBrowserFallback = useCallback(
    (cleaned: string, key: string, reqId: number) => {
      if (!browserTtsSupported || reqId !== speechRequestIdRef.current) {
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        setSpeakingMessageKey(null);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = 'vi-VN';
        utterance.rate = 0.96;
        utterance.pitch = 1.05;
        const viVoice = pickBestVietnameseVoice();
        if (viVoice) {
          utterance.voice = viVoice;
        }
        utterance.onstart = () => {
          if (reqId !== speechRequestIdRef.current) return;
          setIsLoadingSpeech(false);
          setIsSpeaking(true);
          setSpeakingMessageKey(key);
        };
        utterance.onend = () => {
          if (reqId !== speechRequestIdRef.current) return;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setSpeakingMessageKey(null);
        };
        utterance.onerror = () => {
          if (reqId !== speechRequestIdRef.current) return;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setSpeakingMessageKey(null);
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        setSpeakingMessageKey(null);
      }
    },
    [browserTtsSupported]
  );

  const playAudioUrl = useCallback(
    (url: string, key: string, reqId: number, fallbackText: string) => {
      const el = getOrCreateAudioEl();
      if (!el || reqId !== speechRequestIdRef.current) return;

      el.onended = () => {
        if (reqId !== speechRequestIdRef.current) return;
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        setSpeakingMessageKey(null);
      };
      el.onerror = () => {
        if (reqId !== speechRequestIdRef.current) return;
        speakWithBrowserFallback(fallbackText, key, reqId);
      };

      el.src = url;
      el.volume = 1;
      el.currentTime = 0;

      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (reqId !== speechRequestIdRef.current) {
              el.pause();
              return;
            }
            setIsLoadingSpeech(false);
            setIsSpeaking(true);
            setSpeakingMessageKey(key);
          })
          .catch(() => {
            if (reqId !== speechRequestIdRef.current) return;
            speakWithBrowserFallback(fallbackText, key, reqId);
          });
      } else {
        setIsLoadingSpeech(false);
        setIsSpeaking(true);
        setSpeakingMessageKey(key);
      }
    },
    [getOrCreateAudioEl, speakWithBrowserFallback]
  );

  const speakText = useCallback(
    async (rawText: string, messageKey?: string) => {
      if (!ttsSupported) return;
      const cleaned = formatVietnameseMathForSpeech(rawText);
      if (!cleaned) return;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }

      stopSpeaking();

      const reqId = speechRequestIdRef.current;
      const key = messageKey || 'active';
      setSpeakingMessageKey(key);

      const cachedUrl = audioCacheRef.current.get(cleaned);
      if (cachedUrl) {
        playAudioUrl(cachedUrl, key, reqId, cleaned);
        return;
      }

      setIsLoadingSpeech(true);
      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        const res = await fetch('/api/audio/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleaned }),
          signal: controller.signal,
        });

        if (reqId !== speechRequestIdRef.current) return;
        if (!res.ok) throw new Error('TTS API unavailable');

        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) throw new Error('Empty TTS audio');
        if (reqId !== speechRequestIdRef.current) return;

        const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');

        if (audioCacheRef.current.size >= MAX_AUDIO_CACHE) {
          const oldestKey = audioCacheRef.current.keys().next().value;
          if (oldestKey !== undefined) {
            const oldestUrl = audioCacheRef.current.get(oldestKey);
            if (oldestUrl) URL.revokeObjectURL(oldestUrl);
            audioCacheRef.current.delete(oldestKey);
          }
        }
        audioCacheRef.current.set(cleaned, blobUrl);

        playAudioUrl(blobUrl, key, reqId, cleaned);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId !== speechRequestIdRef.current) return;
        speakWithBrowserFallback(cleaned, key, reqId);
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }
    },
    [playAudioUrl, speakWithBrowserFallback, stopSpeaking, ttsSupported]
  );

  const cleanupVad = useCallback(() => {
    if (vadRafRef.current !== null) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore
      }
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopMediaRecorder = useCallback(() => {
    cleanupVad();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, [cleanupVad]);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    stopMediaRecorder();
    setIsListening(false);
    setListeningMode(null);
  }, [stopMediaRecorder]);

  const startFallbackRecorder = useCallback(async () => {
    if (!recorderSupported) {
      setVoiceError('Trình duyệt này chưa hỗ trợ ghi âm giọng nói. Con hãy mở bằng Safari hoặc Chrome nhé!');
      return;
    }
    setVoiceError('');
    manualStopRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      mediaChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          mediaChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        cleanupVad();
        setIsListening(false);
        setListeningMode(null);
        const chunks = mediaChunksRef.current;
        mediaChunksRef.current = [];
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        if (chunks.length === 0) return;

        const rawMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
        const safeMime = rawMime.startsWith('audio/') ? rawMime : 'audio/mp4';
        const blob = new Blob(chunks, { type: safeMime });
        if (blob.size < 300) {
          setVoiceError('Đoạn ghi âm quá ngắn. Con bấm Micro nói rõ câu rồi dừng nhé!');
          return;
        }

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const str = String(reader.result || '');
              resolve(str.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/audio/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: safeMime }),
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) throw new Error(data.error || 'Không thể nhận diện giọng nói.');
          const spoken = (data.text || '').trim();
          if (spoken) {
            const prefix = baseTextRef.current.trim();
            onTranscriptRef.current(prefix ? `${prefix} ${spoken}` : spoken);
          } else {
            setVoiceError('Chưa nghe rõ lời con nói, con bấm Micro nói lại gần máy hơn nhé!');
          }
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'Lỗi nhận diện giọng nói.');
        } finally {
          setIsTranscribing(false);
        }
      };

      baseTextRef.current = getCurrentInputRef.current();
      recorder.start(250);
      setIsListening(true);
      setListeningMode('recorder');

      // Live audio level meter + automatic stop after 1.9s of silence once student finishes speaking
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);

          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          let hasSpoken = false;
          let lastLoudAt = performance.now();
          const startedAt = performance.now();

          const tick = () => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
            analyser.getByteTimeDomainData(dataArr);
            let sumSq = 0;
            for (let i = 0; i < dataArr.length; i++) {
              const v = (dataArr[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / dataArr.length);
            const level = Math.min(100, Math.round(rms * 350));
            setAudioLevel(level);

            const now = performance.now();
            if (level > 12) {
              hasSpoken = true;
              lastLoudAt = now;
            } else if (hasSpoken && now - lastLoudAt > 1900 && now - startedAt > 1500) {
              // Student finished speaking -> auto-stop and transcribe immediately
              stopMediaRecorder();
              return;
            } else if (now - startedAt > 25000) {
              // Max 25s safety cap
              stopMediaRecorder();
              return;
            }
            vadRafRef.current = requestAnimationFrame(tick);
          };
          vadRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // AudioContext optional; manual Dừng still works seamlessly
      }
    } catch {
      setVoiceError('Chưa được cấp quyền Micro. Con hãy bấm "Cho phép" Micro trên điện thoại hoặc mở trang bằng Safari/Chrome nhé!');
      setIsListening(false);
      setListeningMode(null);
    }
  }, [cleanupVad, recorderSupported, stopMediaRecorder]);

  const startListening = useCallback(() => {
    setVoiceError('');
    stopSpeaking();
    // NOTE: Never call primeSpeech() here! Playing audio right before opening the mic
    // locks iOS AudioSession into playback mode and silently breaks SpeechRecognition.
    manualStopRef.current = false;
    gotAnyResultRef.current = false;

    const Ctor = getSpeechRecognitionCtor();
    const shouldUseRecorder =
      !Ctor || preferRecorderRef.current || isEmbeddedOrRestrictedWebView();

    if (shouldUseRecorder) {
      void startFallbackRecorder();
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }

      const recognition = new Ctor();
      recognition.lang = 'vi-VN';
      recognition.continuous = !isMobileBrowser();
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      baseTextRef.current = getCurrentInputRef.current();
      const startedAt = Date.now();
      let startedOk = false;

      // Watchdog: if browser never fires onstart within 1.8s, switch to MediaRecorder + AI transcribe
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
      }
      startWatchdogRef.current = window.setTimeout(() => {
        if (!startedOk && !manualStopRef.current && recorderSupported) {
          preferRecorderRef.current = true;
          try {
            recognition.abort();
          } catch {
            // Ignore
          }
          recognitionRef.current = null;
          void startFallbackRecorder();
        }
      }, 1800);

      recognition.onstart = () => {
        startedOk = true;
        if (startWatchdogRef.current !== null) {
          window.clearTimeout(startWatchdogRef.current);
          startWatchdogRef.current = null;
        }
        setIsListening(true);
        setListeningMode('live');
        setVoiceError('');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let fullTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript || '';
          fullTranscript += piece;
        }
        const spokenSoFar = fullTranscript.trim();
        if (spokenSoFar) {
          gotAnyResultRef.current = true;
        }
        const prefix = baseTextRef.current.trim();
        const combined = prefix
          ? spokenSoFar
            ? `${prefix} ${spokenSoFar}`
            : prefix
          : spokenSoFar;
        onTranscriptRef.current(combined);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (startWatchdogRef.current !== null) {
          window.clearTimeout(startWatchdogRef.current);
          startWatchdogRef.current = null;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          if (recorderSupported && event.error === 'service-not-allowed') {
            preferRecorderRef.current = true;
            setIsListening(false);
            setListeningMode(null);
            recognitionRef.current = null;
            void startFallbackRecorder();
            return;
          }
          setVoiceError(
            'Chưa được cấp quyền Micro. Con bấm biểu tượng Micro/khóa trên thanh địa chỉ và chọn "Cho phép" nhé!'
          );
        } else if (event.error === 'no-speech') {
          setVoiceError('Chưa nghe thấy giọng nói, con bấm Micro và nói to, rõ ràng hơn nhé!');
        } else if (event.error !== 'aborted') {
          preferRecorderRef.current = true;
          setIsListening(false);
          setListeningMode(null);
          recognitionRef.current = null;
          if (recorderSupported) {
            void startFallbackRecorder();
            return;
          }
          setVoiceError('Không thể thu âm lúc này. Con thử nói lại hoặc gõ trực tiếp nhé!');
        }
        setIsListening(false);
        setListeningMode(null);
      };

      recognition.onend = () => {
        if (startWatchdogRef.current !== null) {
          window.clearTimeout(startWatchdogRef.current);
          startWatchdogRef.current = null;
        }
        const elapsed = Date.now() - startedAt;
        recognitionRef.current = null;
        setIsListening(false);
        setListeningMode(null);

        // If SpeechRecognition silently died right after starting with 0 words, fall back seamlessly
        if (!manualStopRef.current && !gotAnyResultRef.current && elapsed < 2200 && recorderSupported) {
          preferRecorderRef.current = true;
          void startFallbackRecorder();
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      if (recorderSupported) {
        preferRecorderRef.current = true;
        void startFallbackRecorder();
      } else {
        setVoiceError('Trình duyệt chưa hỗ trợ thu âm trực tiếp.');
      }
    }
  }, [recorderSupported, startFallbackRecorder, stopSpeaking]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Clean up mic, speaker & cached blob URLs when component unmounts
  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      if (startWatchdogRef.current !== null) {
        window.clearTimeout(startWatchdogRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
      stopMediaRecorder();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
      }
      if (audioElRef.current) {
        try {
          audioElRef.current.pause();
        } catch {
          // Ignore
        }
      }
      if (browserTtsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [browserTtsSupported, stopMediaRecorder]);

  return {
    autoSpeak,
    setAutoSpeak,
    isListening,
    listeningMode,
    audioLevel,
    isTranscribing,
    isLoadingSpeech,
    isSpeaking,
    speakingMessageKey,
    voiceError,
    clearVoiceError: () => setVoiceError(''),
    sttSupported,
    ttsSupported,
    startListening,
    stopListening,
    toggleListening,
    speakText,
    stopSpeaking,
    primeSpeech,
  };
}
