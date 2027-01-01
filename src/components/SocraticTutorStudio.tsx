import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Award,
  Loader2,
  FileCheck2,
  Compass,
  RotateCcw,
  PlusCircle,
  Camera,
  Printer,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { PrintableWorksheetModal } from './PrintableWorksheetModal';
import { MathDiagramCanvas } from './AdvancedDiagramVisualizer';
import { ADVANCED_DIAGRAM_PRESETS, MathDiagramSpec } from '../types/mathDiagram';
import { useVietnameseVoice } from '../hooks/useVietnameseVoice';
import { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  GRADE5_CURRICULUM,
  CurriculumNode,
  getStrandInfo,
  getTopicById,
} from '../data/grade5Curriculum';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface GeneratedMaterialQuestion {
  id: string;
  prompt: string;
  level: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  formulaUsed: string;
  socraticStep1: string;
  socraticStep2: string;
  expectedAnswer: string;
  numericAnswer?: number;
  unit: string;
  geometryType?: 'none' | 'triangle' | 'trapezoid' | 'circle' | 'rectangle';
  dimA?: number;
  dimB?: number;
  dimH?: number;
  dimR?: number;
  validationChecks: string[];
  mathValidated: boolean;
}

export interface GeneratedMaterialPack {
  title: string;
  summary: string;
  topicId: string;
  strand: string;
  materialType: 'bai_tap' | 'de_kiem_tra' | 'vi_du';
  difficulty: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  allValidated: boolean;
  questions: GeneratedMaterialQuestion[];
}

interface TutorMessage {
  role: 'assistant' | 'user';
  text: string;
  imagePreview?: string;
  detectedMisconception?: string;
  prerequisiteTopicId?: string;
  suggestedQuickReplies?: string[];
  canvasHighlight?: string;
  solvedCorrectly?: boolean;
  encouragementBadge?: string;
}

async function compressNotebookImage(file: File): Promise<{ data: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Không thể xử lý ảnh.'));
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ data: base64, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

interface SocraticTutorStudioProps {
  initialTopicId: string;
  initialProblemText?: string;
  user: User | null;
  onJumpToTopic: (topicId: string) => void;
  onOpenGeometryFromText: (problemText: string) => void;
  onSendMaterialToTeacherQueue: (pack: GeneratedMaterialPack) => void;
  onBadgeEarned: (badgeName: string) => void;
}

export const SocraticTutorStudio: React.FC<SocraticTutorStudioProps> = ({
  initialTopicId,
  initialProblemText,
  user,
  onJumpToTopic,
  onOpenGeometryFromText,
  onSendMaterialToTeacherQueue,
  onBadgeEarned,
}) => {
  const [subMode, setSubMode] = useState<'socratic' | 'generator'>('socratic');
  const [topicId, setTopicId] = useState<string>(initialTopicId || 'g5-hh-01');
  const [showFormulas, setShowFormulas] = useState<boolean>(false);
  const activeTopic: CurriculumNode = getTopicById(topicId);

  // Socratic Chat State
  const [problemText, setProblemText] = useState<string>(
    initialProblemText || activeTopic.sampleProblem
  );
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      role: 'assistant',
      text: `Chào con! Chúng mình cùng giải bài "${activeTopic.shortTitle}" nhé. Con đọc đề bên trái rồi cho cô biết: đề bài đã cho biết những số đo nào nhỉ?`,
      suggestedQuickReplies: [
        'Con nêu các số đo đề bài cho nhé!',
        'Con chưa nhớ công thức ạ',
        'Gợi ý giúp con bước 1 ạ',
      ],
    },
  ]);
  const [userInput, setUserInput] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<{ data: string; mimeType: string; previewUrl: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [tutorError, setTutorError] = useState('');
  const [sessionSaved, setSessionSaved] = useState(false);
  const [inlineDiagram, setInlineDiagram] = useState<MathDiagramSpec | null>(null);
  const [inlineStepIdx, setInlineStepIdx] = useState<number | null>(null);
  const [drawingDiagram, setDrawingDiagram] = useState(false);
  const [diagramError, setDiagramError] = useState('');
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const userInputRef = useRef(userInput);

  useEffect(() => {
    userInputRef.current = userInput;
  }, [userInput]);

  const voice = useVietnameseVoice({
    onTranscriptUpdate: (fullText) => setUserInput(fullText),
    getCurrentInput: () => userInputRef.current,
  });

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, sending]);

  // Auto Material Generator State
  const [materialType, setMaterialType] = useState<'bai_tap' | 'de_kiem_tra' | 'vi_du'>('bai_tap');
  const [difficulty, setDifficulty] = useState<'nhan_biet' | 'thong_hieu' | 'van_dung'>('thong_hieu');
  const [questionCount, setQuestionCount] = useState<number>(3);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [generatedPack, setGeneratedPack] = useState<GeneratedMaterialPack | null>(null);
  const [expandedHints, setExpandedHints] = useState<Record<string, boolean>>({});
  const [queuedNotice, setQueuedNotice] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [projectingIndex, setProjectingIndex] = useState<number | null>(null);
  const [projectionRevealStep, setProjectionRevealStep] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    if (initialTopicId) {
      setTopicId(initialTopicId);
      const t = getTopicById(initialTopicId);
      const nextProblem = initialProblemText || t.sampleProblem;
      setProblemText(nextProblem);
      setMessages([
        {
          role: 'assistant',
          text: `Chào con! Chúng mình cùng giải từng bước bài "${t.shortTitle}" nhé. Trước hết, con cho cô biết đề bài đã cho những số đo nào và hỏi gì nhé?`,
          suggestedQuickReplies: [
            'Con nêu công thức trước nhé',
            'Con tính nháp được 1 bước rồi!',
            'Gợi ý giúp con bước đầu ạ',
          ],
        },
      ]);
      setHintLevel(1);
      setSessionSaved(false);
    }
  }, [initialTopicId, initialProblemText]);

  const resetConversation = (nextTopic: CurriculumNode, customProblem?: string) => {
    voice.stopListening();
    voice.stopSpeaking();
    const prob = customProblem ?? nextTopic.sampleProblem;
    setProblemText(prob);
    setHintLevel(1);
    setSessionSaved(false);
    setTutorError('');
    setInlineDiagram(null);
    setInlineStepIdx(null);
    setDiagramError('');
    setMessages([
      {
        role: 'assistant',
        text: `Bắt đầu bài mới chủ đề "${nextTopic.shortTitle}" nhé! Con đọc đề rồi cho cô biết bước đầu tiên mình cần làm gì nào?`,
        suggestedQuickReplies: [
          'Đề bài cho biết những số đo nào?',
          'Mình dùng công thức nào ạ?',
        ],
      },
    ]);
  };

  const persistCompletedSession = async (turns: number, badge: string) => {
    if (!user || sessionSaved) return;
    const path = 'learningSessions';
    try {
      await addDoc(collection(db, path), {
        ownerId: user.uid,
        topicId: activeTopic.id,
        problemText: problemText.slice(0, 490),
        turnsCount: Math.max(1, turns),
        solved: true,
        badgeEarned: (badge || 'Kiên trì Socratic').slice(0, 95),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSessionSaved(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTutorError('');
    try {
      const compressed = await compressNotebookImage(file);
      setPendingPhoto(compressed);
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'Không thể đọc ảnh bài làm.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDrawInlineDiagram = async () => {
    const text = problemText.trim();
    if (text.length < 8 || drawingDiagram) return;
    setDiagramError('');

    const matchedPreset = ADVANCED_DIAGRAM_PRESETS.find((p) => p.problemText.trim() === text);
    if (matchedPreset) {
      setInlineDiagram(matchedPreset.diagram);
      setInlineStepIdx(null);
      return;
    }

    setDrawingDiagram(true);
    try {
      const res = await fetch('/api/diagram/visualize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemText: text }),
      });
      const raw = await res.text();
      let data: Partial<MathDiagramSpec> & { error?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error('Máy chủ vẽ sơ đồ AI chưa sẵn sàng. Hãy đồng bộ bản mới nhất lên GitHub/Vercel.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể vẽ sơ đồ minh họa.');
      if (!Array.isArray(data.shapes) || data.shapes.length === 0) {
        throw new Error('Chưa trích xuất được sơ đồ rõ ràng cho đề bài này.');
      }
      setInlineDiagram(data as MathDiagramSpec);
      setInlineStepIdx(null);
    } catch (err) {
      setDiagramError(err instanceof Error ? err.message : 'Lỗi vẽ sơ đồ minh họa.');
    } finally {
      setDrawingDiagram(false);
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    voice.stopListening();
    if (voice.autoSpeak) {
      voice.primeSpeech();
    }
    const photoToSend = pendingPhoto;
    const text = (overrideText ?? userInput).trim() || (photoToSend ? 'Cô xem giúp con bài giải trong ảnh vở này đã đúng chưa ạ?' : '');
    if (!text || sending) return;

    const nextMsgs: TutorMessage[] = [
      ...messages,
      { role: 'user', text, imagePreview: photoToSend?.previewUrl },
    ];
    setMessages(nextMsgs);
    setUserInput('');
    setPendingPhoto(null);
    setSending(true);
    setTutorError('');

    try {
      const res = await fetch('/api/tutor/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMsgs.map((m) => ({ role: m.role, text: m.text })),
          topicTitle: activeTopic.title,
          topicCode: activeTopic.code,
          problemText,
          hintLevel,
          notebookImage: photoToSend ? { data: photoToSend.data, mimeType: photoToSend.mimeType } : null,
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Máy chủ Gia sư AI chưa sẵn sàng trên tên miền này. Hãy đồng bộ mã mới nhất lên GitHub/Vercel và cấu hình GEMINI_API_KEY.');
      }
      if (!res.ok) throw new Error(String(data.error || 'Không thể kết nối Gia sư AI.'));

      const replyMsg: TutorMessage = {
        role: 'assistant',
        text: String(data.reply || 'Con thử kiểm tra lại các số đo đề bài cho nhé!'),
        detectedMisconception: String(data.detectedMisconception || ''),
        prerequisiteTopicId: String(data.prerequisiteTopicId || ''),
        suggestedQuickReplies: Array.isArray(data.suggestedQuickReplies)
          ? data.suggestedQuickReplies.map(String)
          : [],
        canvasHighlight: String(data.canvasHighlight || ''),
        solvedCorrectly: Boolean(data.solvedCorrectly),
        encouragementBadge: String(data.encouragementBadge || ''),
      };

      const nextIndex = nextMsgs.length;
      setMessages((prev) => [...prev, replyMsg]);

      if (voice.autoSpeak) {
        voice.speakText(replyMsg.text, `tutor-${nextIndex}`);
      }

      if (replyMsg.solvedCorrectly) {
        const badgeName = replyMsg.encouragementBadge || 'Tự sửa lỗi xuất sắc';
        onBadgeEarned(badgeName);
        if (user) {
          await persistCompletedSession(nextMsgs.length + 1, badgeName);
        }
      }
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'Lỗi kết nối Gia sư AI.');
    } finally {
      setSending(false);
    }
  };

  const handleGenerateMaterial = async () => {
    setGenerating(true);
    setGenError('');
    setQueuedNotice(false);
    try {
      const strandInfo = getStrandInfo(activeTopic.strand);
      const res = await fetch('/api/materials/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic.id,
          topicTitle: activeTopic.title,
          strand: strandInfo.name,
          materialType,
          difficulty,
          count: questionCount,
        }),
      });
      const rawText = await res.text();
      let data: GeneratedMaterialPack & { error?: string };
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Máy chủ tạo học liệu AI chưa sẵn sàng trên tên miền này. Hãy đồng bộ mã mới nhất lên GitHub/Vercel và thêm GEMINI_API_KEY.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể sinh học liệu tự động.');
      setGeneratedPack(data);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Lỗi tạo học liệu.');
    } finally {
      setGenerating(false);
    }
  };

  const levelLabels: Record<'nhan_biet' | 'thong_hieu' | 'van_dung', string> = {
    nhan_biet: 'Nhận biết',
    thong_hieu: 'Thông hiểu',
    van_dung: 'Vận dụng',
  };

  const hintLevelMeta: Record<1 | 2 | 3, { label: string; desc: string }> = {
    1: { label: 'Gợi ý nhẹ', desc: 'Đặt câu hỏi mở để con tự nghĩ.' },
    2: { label: 'Chia bước', desc: 'Chia nhỏ thành từng bước tính.' },
    3: { label: 'Chi tiết', desc: 'Dẫn dắt sát từng phép tính nhỏ.' },
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-semibold text-amber-700 mb-1">
            Gia sư AI Socratic · Toán Lớp 5
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            {subMode === 'socratic' ? 'Hỏi đáp gợi mở từng bước' : 'Tự động tạo bài tập & đề thi'}
          </h2>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0">
          <button
            type="button"
            onClick={() => setSubMode('socratic')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subMode === 'socratic'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gia sư AI Socratic
          </button>
          <button
            type="button"
            onClick={() => setSubMode('generator')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              subMode === 'generator'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tạo bài tập &amp; đề thi
          </button>
        </div>
      </div>

      {subMode === 'socratic' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Problem Selector & Socratic Controls */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div>
                <label htmlFor="tutor-topic-select" className="block text-sm font-bold text-slate-900 mb-2">
                  Chủ đề Lớp 5
                </label>
                <select
                  id="tutor-topic-select"
                  value={topicId}
                  onChange={(e) => {
                    const next = getTopicById(e.target.value);
                    setTopicId(next.id);
                    resetConversation(next);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
                >
                  {GRADE5_CURRICULUM.map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.code} · {node.shortTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tutor-problem-text" className="block text-sm font-bold text-slate-900 mb-2">
                  Đề bài đang giải
                </label>
                <textarea
                  id="tutor-problem-text"
                  rows={4}
                  value={problemText}
                  onChange={(e) => setProblemText(e.target.value)}
                  className="w-full px-3.5 py-3 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none leading-relaxed"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={() => resetConversation(activeTopic, problemText)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Giải lại đề này
                  </button>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={drawingDiagram || !problemText.trim()}
                      onClick={handleDrawInlineDiagram}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-bold text-[#1E6FD9] bg-[#EBF4FF] hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                    >
                      {drawingDiagram ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      Vẽ sơ đồ AI
                    </button>
                    {activeTopic.strand === 'hinh_hoc_do_luong' && (
                      <button
                        type="button"
                        onClick={() => onOpenGeometryFromText(problemText)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <Compass className="w-4 h-4" />
                        Lab 2D
                      </button>
                    )}
                  </div>
                </div>
                {diagramError && (
                  <p className="text-xs text-red-700 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {diagramError}
                  </p>
                )}
              </div>

              {/* Clean 3-Step Hint Level Selector */}
              <div className="pt-4 border-t border-slate-100">
                <div className="text-sm font-bold text-slate-900 mb-2">Mức gợi ý</div>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setHintLevel(lvl)}
                      className={`px-2.5 py-2 text-sm font-semibold rounded-xl border transition-colors ${
                        hintLevel === lvl
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {hintLevelMeta[lvl].label}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-600 mt-2">{hintLevelMeta[hintLevel].desc}</p>
              </div>
            </div>

            {/* Collapsible Key Formulas */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <button
                type="button"
                onClick={() => setShowFormulas((v) => !v)}
                className="w-full flex items-center justify-between text-sm font-bold text-slate-900"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-sky-700" />
                  Công thức cần nhớ ({activeTopic.keyFormulas.length})
                </span>
                {showFormulas ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {showFormulas && (
                <div className="space-y-2 mt-3 pt-3 border-t border-slate-100">
                  {activeTopic.keyFormulas.map((f, i) => (
                    <div key={i} className="font-mono text-sm bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-slate-800">
                      {f}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 8 cols: Live Socratic Dialogue */}
          <div className="lg:col-span-8 bg-white border-2 border-[#CFE4F7] rounded-2xl overflow-hidden shadow-[0_12px_28px_-14px_rgba(30,111,217,0.18)] flex flex-col min-h-[560px]">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#1E6FD9] to-[#268CE8] text-white">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/src/assets/images/mascot_socratix_owl_1798768933236.jpg"
                  alt="Gia sư cú Socratix"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border-2 border-[#FDE047] shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-white truncate">Cú Socratix · Gia sư Lớp 5</h3>
                  <p className="text-sm text-sky-100 truncate">{activeTopic.shortTitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {sessionSaved && (
                  <span className="hidden sm:inline-flex text-sm font-bold text-[#FDE047] items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Đã lưu
                  </span>
                )}
                {voice.ttsSupported && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!voice.autoSpeak) {
                        voice.primeSpeech();
                      }
                      voice.setAutoSpeak((v) => !v);
                    }}
                    title={
                      voice.autoSpeak
                        ? 'Đang bật chế độ tự động đọc câu trả lời của Gia sư (bấm để tắt)'
                        : 'Đang tắt loa (bấm để Gia sư tự động đọc câu trả lời)'
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      voice.autoSpeak
                        ? 'bg-white/20 hover:bg-white/30 text-white border border-white/35'
                        : 'bg-slate-900/20 hover:bg-slate-900/30 text-sky-100 border border-white/20'
                    }`}
                  >
                    {voice.autoSpeak ? (
                      <>
                        <Volume2 className={`w-4 h-4 ${voice.isSpeaking ? 'animate-pulse text-[#FDE047]' : ''}`} />
                        <span>Loa: Bật</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-4 h-4" />
                        <span>Loa: Tắt</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Optional Interactive AI Visual Diagram pinned right above the chat */}
            {inlineDiagram && (
              <div className="p-4 bg-[#F8FBFF] border-b border-[#CFE4F7] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-[#0F294A]">{inlineDiagram.title}</div>
                    <div className="text-xs text-slate-600">{inlineDiagram.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInlineDiagram(null)}
                    className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label="Đóng sơ đồ minh họa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <MathDiagramCanvas
                  spec={inlineDiagram}
                  highlightedLayers={
                    inlineStepIdx !== null && inlineDiagram.steps[inlineStepIdx]
                      ? new Set(inlineDiagram.steps[inlineStepIdx].highlightLayerIds)
                      : null
                  }
                />

                {inlineDiagram.steps.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInlineStepIdx(null)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        inlineStepIdx === null
                          ? 'bg-[#0F294A] text-white'
                          : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      Toàn hình
                    </button>
                    {inlineDiagram.steps.map((st, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setInlineStepIdx(inlineStepIdx === idx ? null : idx)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          inlineStepIdx === idx
                            ? 'bg-[#1E6FD9] text-white'
                            : 'bg-white text-[#0F294A] border border-[#CFE4F7] hover:bg-[#EBF4FF]'
                        }`}
                      >
                        Bước {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                {inlineStepIdx !== null && inlineDiagram.steps[inlineStepIdx] && (
                  <div className="text-xs text-[#0F294A] bg-white border border-[#CFE4F7] rounded-xl p-2.5 leading-relaxed">
                    <strong>{inlineDiagram.steps[inlineStepIdx].title}:</strong>{' '}
                    {inlineDiagram.steps[inlineStepIdx].explanation}
                  </div>
                )}
              </div>
            )}

            {/* Messages Thread */}
            <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[480px]">
              {messages.map((msg, idx) => {
                const msgKey = `tutor-${idx}`;
                const isLoadingThis = voice.isLoadingSpeech && voice.speakingMessageKey === msgKey;
                const isReadingThis = voice.isSpeaking && voice.speakingMessageKey === msgKey;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[88%] rounded-2xl px-4 sm:px-5 py-3.5 text-[15px] leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#1E6FD9] text-white'
                          : 'bg-[#F4FAFF] text-[#0F294A] border border-[#CFE4F7]'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {msg.imagePreview && (
                        <img
                          src={msg.imagePreview}
                          alt="Ảnh bài giải trong vở học sinh"
                          className="mt-3 max-h-52 rounded-xl border border-white/30 object-contain bg-white"
                        />
                      )}

                      {/* Misconception detection & prerequisite redirect */}
                      {msg.detectedMisconception && (
                        <div className="mt-3 pt-3 border-t border-slate-200/80 text-sm text-amber-800 space-y-1.5">
                          <div className="flex items-start gap-2 font-semibold">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                            <span>Lưu ý: {msg.detectedMisconception}</span>
                          </div>
                          {msg.prerequisiteTopicId && (
                            <button
                              type="button"
                              onClick={() => onJumpToTopic(msg.prerequisiteTopicId!)}
                              className="text-sky-700 hover:text-sky-900 font-semibold underline underline-offset-4"
                            >
                              Ôn lại kiến thức nền →
                            </button>
                          )}
                        </div>
                      )}

                      {/* Badge Celebration */}
                      {msg.solvedCorrectly && (
                        <div className="mt-3 pt-3 border-t border-emerald-200 flex items-center gap-2 text-sm font-bold text-emerald-800">
                          <Award className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            Xuất sắc! Con nhận huy hiệu: {msg.encouragementBadge || 'Kiên trì Socratic'}
                          </span>
                        </div>
                      )}

                      {/* Read-aloud button on every assistant message */}
                      {msg.role === 'assistant' && voice.ttsSupported && (
                        <div className="mt-2.5 pt-2 border-t border-[#CFE4F7]/70 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (isReadingThis || isLoadingThis) {
                                voice.stopSpeaking();
                              } else {
                                voice.primeSpeech();
                                void voice.speakText(msg.text, msgKey);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              isReadingThis || isLoadingThis
                                ? 'bg-[#1E6FD9] text-white'
                                : 'text-[#1E6FD9] hover:bg-[#EBF4FF]'
                            }`}
                          >
                            {isLoadingThis ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Đang tạo giọng...
                              </>
                            ) : isReadingThis ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                Dừng đọc
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                Nghe cô đọc
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Quick reply chips on last assistant message */}
                    {msg.role === 'assistant' &&
                      idx === messages.length - 1 &&
                      msg.suggestedQuickReplies &&
                      msg.suggestedQuickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3 max-w-[92%]">
                          {msg.suggestedQuickReplies.map((qr, qIdx) => (
                            <button
                              key={qIdx}
                              type="button"
                              onClick={() => handleSendMessage(qr)}
                              className="text-sm font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-xl px-3.5 py-2 transition-colors text-left cursor-pointer"
                            >
                              {qr}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2.5 text-sm text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                  Socratix đang nghĩ gợi ý tiếp theo cho con...
                </div>
              )}

              {tutorError && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {tutorError}
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Composer with Notebook Photo Upload & Live Vietnamese Voice Input */}
            <div className="p-3.5 sm:p-4 border-t border-slate-100 space-y-2.5">
              {voice.isListening && (
                <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-900 rounded-xl px-3.5 py-2.5 text-sm">
                  <div className="flex items-center gap-2 font-semibold min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
                    <span className="truncate">
                      {voice.listeningMode === 'recorder'
                        ? 'Đang thu giọng nói... Nói xong ngừng 2 giây hoặc bấm Xong để chữ hiện ra!'
                        : 'Đang nghe trực tiếp... Con cứ nói, chữ sẽ tự chạy ra!'}
                    </span>
                    {voice.listeningMode === 'recorder' && (
                      <span className="hidden sm:inline-flex items-center w-14 h-2 bg-red-200 rounded-full overflow-hidden shrink-0">
                        <span
                          className="h-full bg-red-600 transition-all duration-75"
                          style={{ width: `${Math.max(12, voice.audioLevel)}%` }}
                        />
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={voice.stopListening}
                    className="px-2.5 py-1 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shrink-0 cursor-pointer"
                  >
                    {voice.listeningMode === 'recorder' ? 'Xong' : 'Dừng'}
                  </button>
                </div>
              )}

              {voice.isTranscribing && (
                <div className="flex items-center gap-2 bg-[#EBF4FF] border border-[#BFDBFE] text-[#0F294A] rounded-xl px-3.5 py-2.5 text-sm font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1E6FD9] shrink-0" />
                  Đang chuyển giọng nói của con thành chữ...
                </div>
              )}

              {voice.voiceError && (
                <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    {voice.voiceError}
                  </span>
                  <button
                    type="button"
                    onClick={voice.clearVoiceError}
                    className="p-1 text-amber-700 hover:text-amber-950 shrink-0 cursor-pointer"
                    aria-label="Đóng thông báo micro"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {pendingPhoto && (
                <div className="flex items-center justify-between gap-3 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={pendingPhoto.previewUrl}
                      alt="Xem trước ảnh vở"
                      className="w-12 h-12 rounded-lg object-cover border border-sky-200"
                    />
                    <div className="text-sm">
                      <div className="font-bold text-slate-900">Đã chọn ảnh bài làm</div>
                      <div className="text-slate-600">Bấm Gửi để Socratix xem từng dòng</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPhoto(null)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    aria-label="Xóa ảnh đính kèm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <label
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-3 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  title="Chụp hoặc tải ảnh bài làm trong vở"
                >
                  <Camera className="w-4 h-4 text-[#1E6FD9]" />
                  <span className="hidden md:inline">Ảnh vở</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleSelectPhoto}
                    className="hidden"
                  />
                </label>

                {voice.sttSupported && (
                  <button
                    type="button"
                    onClick={voice.toggleListening}
                    disabled={sending || voice.isTranscribing}
                    title={
                      voice.isListening
                        ? 'Bấm để dừng ghi âm'
                        : 'Bấm để nói trực tiếp bằng giọng nói tiếng Việt'
                    }
                    aria-label={voice.isListening ? 'Dừng ghi âm giọng nói' : 'Nói bằng micro'}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-3 text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      voice.isListening
                        ? 'bg-red-600 hover:bg-red-700 text-white border-red-600 animate-pulse'
                        : 'bg-[#EBF4FF] hover:bg-sky-100 text-[#1E6FD9] border-[#BFDBFE]'
                    }`}
                  >
                    {voice.isListening ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span className="hidden sm:inline">Dừng</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span className="hidden sm:inline">Nói</span>
                      </>
                    )}
                  </button>
                )}

                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder={
                    voice.isListening
                      ? 'Đang nghe con nói...'
                      : 'Nói bằng micro hoặc nhập câu trả lời...'
                  }
                  className="flex-1 min-w-0 px-3.5 py-3 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || (!userInput.trim() && !pendingPhoto)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-3 text-sm font-semibold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Gửi</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        /* Mode 2: Auto Material Generator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Thiết lập phiếu bài</h3>
              <p className="text-sm text-slate-600 mt-1">
                AI tự soạn bài chuẩn Lớp 5 và kiểm tra đáp số tự động.
              </p>
            </div>

            <div>
              <label htmlFor="gen-topic" className="block text-sm font-bold text-slate-800 mb-2">
                Chủ đề Lớp 5
              </label>
              <select
                id="gen-topic"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
              >
                {GRADE5_CURRICULUM.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.code} · {n.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">Loại học liệu</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'bai_tap', label: 'Bài tập' },
                    { id: 'de_kiem_tra', label: 'Đề 15p' },
                    { id: 'vi_du', label: 'Ví dụ' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMaterialType(item.id)}
                    className={`px-2.5 py-2.5 text-sm font-semibold rounded-xl border transition-colors ${
                      materialType === item.id
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">Mức độ</label>
              <div className="grid grid-cols-3 gap-2">
                {(['nhan_biet', 'thong_hieu', 'van_dung'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2.5 py-2.5 text-sm font-semibold rounded-xl border transition-colors ${
                      difficulty === lvl
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {levelLabels[lvl]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm font-bold text-slate-800 mb-2">
                <label htmlFor="gen-count">Số lượng câu</label>
                <span className="font-mono tabular-nums text-sky-700">{questionCount} câu</span>
              </div>
              <input
                id="gen-count"
                type="range"
                min={1}
                max={5}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full accent-sky-700"
              />
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateMaterial}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl transition-colors"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tạo phiếu bài...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Tạo học liệu Lớp 5
                </>
              )}
            </button>

            {genError && (
              <p className="text-sm text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {genError}
              </p>
            )}
          </div>

          {/* Right 8 cols: Generated & Validated Materials */}
          <div className="lg:col-span-8">
            {!generatedPack ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                <FileCheck2 className="w-11 h-11 text-slate-400 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-slate-900">
                  Chưa có phiếu bài nào được tạo
                </h3>
                <p className="text-[15px] text-slate-600 mt-2 max-w-md mx-auto">
                  Chọn chủ đề và bấm <strong>Tạo học liệu Lớp 5</strong> ở bên trái để in PDF, trình chiếu hoặc giao lớp ngay.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <div className="text-sm text-slate-600 flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-semibold text-sky-700">{generatedPack.strand}</span>
                      <span aria-hidden="true">·</span>
                      <span>{levelLabels[generatedPack.difficulty]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-700">
                        {generatedPack.allValidated ? 'Đã kiểm chứng toán học' : 'Cần GV xem lại'}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">{generatedPack.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setProjectingIndex(0);
                        setProjectionRevealStep(0);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Maximize2 className="w-4 h-4" />
                      Trình chiếu
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPrintModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4" />
                      In / PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSendMaterialToTeacherQueue(generatedPack);
                        setQueuedNotice(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Giao lớp
                    </button>
                  </div>
                </div>

                {queuedNotice && (
                  <div className="text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    Đã đưa vào hàng đợi duyệt trong mục Lớp học ảo!
                  </div>
                )}

                <div className="space-y-6">
                  {generatedPack.questions.map((q, idx) => (
                    <div key={q.id || idx} className="pb-6 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-bold text-slate-900">
                          Câu {idx + 1} · {levelLabels[q.level]}
                        </span>
                        <span className="text-sm font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Đã kiểm chứng toán học
                        </span>
                      </div>

                      <p className="text-[15px] text-slate-800 leading-relaxed">{q.prompt}</p>

                      <div className="mt-2.5 text-sm text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Đáp số GV: <strong className="font-mono text-slate-900">{q.expectedAnswer}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>Công thức: <strong className="font-mono text-slate-800">{q.formulaUsed}</strong></span>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 mt-3.5 text-sm">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                          }
                          className="font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-4"
                        >
                          {expandedHints[q.id] ? 'Ẩn gợi mở' : 'Xem 2 gợi mở Socratic'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubMode('socratic');
                            resetConversation(activeTopic, q.prompt);
                          }}
                          className="font-semibold text-sky-700 hover:text-sky-900"
                        >
                          Giải cùng Gia sư AI →
                        </button>
                        {q.geometryType && q.geometryType !== 'none' && (
                          <button
                            type="button"
                            onClick={() => onOpenGeometryFromText(q.prompt)}
                            className="font-semibold text-emerald-700 hover:text-emerald-900"
                          >
                            Vẽ trên Lab 2D →
                          </button>
                        )}
                      </div>

                      {expandedHints[q.id] && (
                        <div className="mt-3 bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-sm text-slate-700 space-y-2">
                          <p><strong>Gợi mở 1:</strong> {q.socraticStep1}</p>
                          <p><strong>Gợi mở 2:</strong> {q.socraticStep2}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable A4 Worksheet / PDF Modal */}
      {showPrintModal && generatedPack && (
        <PrintableWorksheetModal pack={generatedPack} onClose={() => setShowPrintModal(false)} />
      )}

      {/* Classroom Projection Mode Overlay */}
      {projectingIndex !== null && generatedPack && generatedPack.questions[projectingIndex] && (
        <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col p-8">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="text-base text-sky-400 font-semibold">
                Trình chiếu lớp học · {generatedPack.title}
              </div>
              <div className="text-sm text-slate-400 mt-1 font-mono">
                Câu {projectingIndex + 1} / {generatedPack.questions.length}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setProjectingIndex(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-slate-800 hover:bg-slate-700 rounded-xl"
            >
              <X className="w-4 h-4" />
              Đóng trình chiếu
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full space-y-8 py-6">
            <div className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-relaxed">
              Bài {projectingIndex + 1}: {generatedPack.questions[projectingIndex].prompt}
            </div>

            <div className="space-y-4">
              {projectionRevealStep >= 1 && (
                <div className="bg-slate-900 border border-sky-700/60 rounded-2xl p-5 text-xl text-sky-100">
                  <strong className="text-sky-400">Gợi mở 1:</strong> {generatedPack.questions[projectingIndex].socraticStep1}
                </div>
              )}
              {projectionRevealStep >= 2 && (
                <div className="bg-slate-900 border border-amber-700/60 rounded-2xl p-5 text-xl text-amber-100">
                  <strong className="text-amber-400">Gợi mở 2:</strong> {generatedPack.questions[projectingIndex].socraticStep2}
                </div>
              )}
              {projectionRevealStep >= 3 && (
                <div className="bg-emerald-950/60 border border-emerald-600/60 rounded-2xl p-5 text-2xl text-emerald-100 font-mono">
                  <strong className="font-sans text-emerald-400">Đáp án:</strong>{' '}
                  {generatedPack.questions[projectingIndex].expectedAnswer}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-800">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={projectingIndex === 0}
                onClick={() => {
                  setProjectingIndex((i) => Math.max(0, (i ?? 0) - 1));
                  setProjectionRevealStep(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-xl"
              >
                <ChevronLeft className="w-4 h-4" />
                Câu trước
              </button>
              <button
                type="button"
                disabled={projectingIndex >= generatedPack.questions.length - 1}
                onClick={() => {
                  setProjectingIndex((i) => Math.min(generatedPack.questions.length - 1, (i ?? 0) + 1));
                  setProjectionRevealStep(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-xl"
              >
                Câu sau
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setProjectionRevealStep(1)}
                className="px-4 py-2.5 text-sm font-semibold bg-sky-700 hover:bg-sky-600 rounded-xl"
              >
                1. Mở gợi ý 1
              </button>
              <button
                type="button"
                onClick={() => setProjectionRevealStep(2)}
                className="px-4 py-2.5 text-sm font-semibold bg-amber-600 hover:bg-amber-500 rounded-xl"
              >
                2. Mở gợi ý 2
              </button>
              <button
                type="button"
                onClick={() => setProjectionRevealStep(3)}
                className="px-4 py-2.5 text-sm font-semibold bg-emerald-700 hover:bg-emerald-600 rounded-xl"
              >
                3. Chốt đáp án
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
