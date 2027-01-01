import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Code2,
  Wand2,
  RotateCcw,
  Send,
  Grid,
  Ruler,
  TriangleRight,
  Loader2,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  Mic,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useVietnameseVoice } from '../hooks/useVietnameseVoice';
import { AdvancedDiagramVisualizer } from './AdvancedDiagramVisualizer';
import {
  MotionSimulationLab,
  SolidBoxNetLab,
  StatsProbabilityLab,
} from './Grade5Simulations';
import {
  GEOMETRY_PRESETS,
  GeometryObject,
  GRID_COLS,
  GRID_ROWS,
  Point2D,
  buildGeometrySVG,
  computeGeometryMetrics,
  dist,
  formatVN,
  round2,
} from '../utils/geometryMath';

interface GeometryLab2DProps {
  initialPresetId?: string;
  onAskFullTutor?: (problemText: string, topicId: string) => void;
}

interface LabCoachMessage {
  role: 'assistant' | 'user';
  text: string;
  quickReplies?: string[];
}

const QUICK_PARSE_SAMPLES = [
  { label: 'Hình thang (4 & 10 cm)', text: 'Cho hình thang ABCD có đáy bé 4 cm, đáy lớn 10 cm và chiều cao 5 cm.' },
  { label: 'Tam giác vuông (8 & 6 cm)', text: 'Cho tam giác vuông ABC có hai cạnh góc vuông dài 8 cm và 6 cm.' },
  { label: 'Hình tròn (r = 3,5 cm)', text: 'Một mặt bàn hình tròn có bán kính 3,5 cm. Tính chu vi và diện tích.' },
];

export const GeometryLab2D: React.FC<GeometryLab2DProps> = ({
  initialPresetId = 'triangle_acute',
  onAskFullTutor,
}) => {
  const [labTab, setLabTab] = useState<'plane2d' | 'diagram' | 'motion' | 'solid3d' | 'stats'>('plane2d');
  const [projectionMode, setProjectionMode] = useState(false);
  const [shape, setShape] = useState<GeometryObject>(
    () => GEOMETRY_PRESETS[initialPresetId] || GEOMETRY_PRESETS.triangle_acute
  );
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showAngles, setShowAngles] = useState(true);
  const [showAltitude, setShowAltitude] = useState(true);
  const [showSetSquare, setShowSetSquare] = useState(false);
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [showValidationDetails, setShowValidationDetails] = useState(false);

  const [wordProblemInput, setWordProblemInput] = useState('');
  const [parsingText, setParsingText] = useState(false);
  const [parseError, setParseError] = useState('');

  const [coachMessages, setCoachMessages] = useState<LabCoachMessage[]>([
    {
      role: 'assistant',
      text: 'Kéo các chấm tròn xanh trên vở ô ly để xem số đo thay đổi nhé! Con muốn hỏi gì về hình đang vẽ?',
      quickReplies: [
        'Cách tính diện tích hình này?',
        'Đường cao ở đâu ạ?',
      ],
    },
  ]);
  const [coachInput, setCoachInput] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const coachInputRef = useRef(coachInput);
  const wordProblemInputRef = useRef(wordProblemInput);

  useEffect(() => {
    coachInputRef.current = coachInput;
  }, [coachInput]);

  useEffect(() => {
    wordProblemInputRef.current = wordProblemInput;
  }, [wordProblemInput]);

  const voice = useVietnameseVoice({
    onTranscriptUpdate: (fullText) => setCoachInput(fullText),
    getCurrentInput: () => coachInputRef.current,
  });

  const problemVoice = useVietnameseVoice({
    onTranscriptUpdate: (fullText) => setWordProblemInput(fullText),
    getCurrentInput: () => wordProblemInputRef.current,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const [hoveredVertex, setHoveredVertex] = useState<number | null>(null);

  useEffect(() => {
    if (initialPresetId && GEOMETRY_PRESETS[initialPresetId]) {
      setShape(GEOMETRY_PRESETS[initialPresetId]);
      setLabTab('plane2d');
    }
  }, [initialPresetId]);

  const metrics = useMemo(() => computeGeometryMetrics(shape), [shape]);

  const canvasLayout = {
    padLeft: 44,
    padTop: 28,
    padRight: 28,
    padBottom: 40,
  };

  const getCellMetrics = (canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const usableW = rect.width - canvasLayout.padLeft - canvasLayout.padRight;
    const usableH = rect.height - canvasLayout.padTop - canvasLayout.padBottom;
    const cell = Math.min(usableW / GRID_COLS, usableH / GRID_ROWS);
    const originX = canvasLayout.padLeft + (usableW - cell * GRID_COLS) / 2;
    const originY = rect.height - canvasLayout.padBottom - (usableH - cell * GRID_ROWS) / 2;
    return { rect, cell, originX, originY };
  };

  useEffect(() => {
    if (labTab !== 'plane2d') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { cell, originX, originY } = getCellMetrics(canvas);
    const toPxX = (gx: number) => originX + gx * cell;
    const toPxY = (gy: number) => originY - gy * cell;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, rect.width, rect.height);

    for (let x = 0; x <= GRID_COLS; x++) {
      const px = toPxX(x);
      ctx.beginPath();
      ctx.moveTo(px, toPxY(0));
      ctx.lineTo(px, toPxY(GRID_ROWS));
      ctx.strokeStyle = x % 2 === 0 ? '#cbd5e1' : '#e2e8f0';
      ctx.lineWidth = x === 0 ? 1.5 : 1;
      ctx.stroke();

      if (x % 2 === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(x), px, toPxY(0) + 20);
      }
    }

    for (let y = 0; y <= GRID_ROWS; y++) {
      const py = toPxY(y);
      ctx.beginPath();
      ctx.moveTo(toPxX(0), py);
      ctx.lineTo(toPxX(GRID_COLS), py);
      ctx.strokeStyle = y % 2 === 0 ? '#cbd5e1' : '#e2e8f0';
      ctx.lineWidth = y === 0 ? 1.5 : 1;
      ctx.stroke();

      if (y % 2 === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '600 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(y), toPxX(0) - 10, py + 4);
      }
    }

    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('cm', toPxX(GRID_COLS) + 4, toPxY(0) + 34);

    if (shape.kind === 'circle' && shape.vertices.length >= 2) {
      const [center, handle] = shape.vertices;
      const cx = toPxX(center.x);
      const cy = toPxY(center.y);
      const rPx = dist(center, handle) * cell;

      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, rPx), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 132, 199, 0.14)';
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      const dx = handle.x - center.x;
      const dy = handle.y - center.y;
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.moveTo(toPxX(center.x - dx), toPxY(center.y - dy));
      ctx.lineTo(toPxX(handle.x), toPxY(handle.y));
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([]);

      const midX = (cx + toPxX(handle.x)) / 2;
      const midY = (cy + toPxY(handle.y)) / 2;
      ctx.fillStyle = '#047857';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`r = ${formatVN(metrics.radius ?? 0)} cm`, midX, midY - 10);
    } else if (shape.vertices.length >= 3) {
      ctx.beginPath();
      shape.vertices.forEach((pt, idx) => {
        const px = toPxX(pt.x);
        const py = toPxY(pt.y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = metrics.validation.valid
        ? 'rgba(253, 224, 71, 0.36)'
        : 'rgba(245, 158, 11, 0.22)';
      ctx.fill();
      ctx.strokeStyle = metrics.validation.valid ? '#1e6fd9' : '#d97706';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (showAltitude && metrics.altitude) {
        const { from, foot, length } = metrics.altitude;
        const fx = toPxX(from.x);
        const fy = toPxY(from.y);
        const hx = toPxX(foot.x);
        const hy = toPxY(foot.y);

        const baseA = shape.vertices[0];
        const baseB = shape.vertices[1];
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.moveTo(toPxX(baseA.x), toPxY(baseA.y));
        ctx.lineTo(hx, hy);
        ctx.moveTo(toPxX(baseB.x), toPxY(baseB.y));
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.beginPath();
        ctx.setLineDash([6, 4]);
        ctx.moveTo(fx, fy);
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.setLineDash([]);

        const sq = 10;
        const dirY = fy < hy ? -1 : 1;
        const dirX = toPxX(baseB.x) >= hx ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(hx, hy + dirY * sq);
        ctx.lineTo(hx + dirX * sq, hy + dirY * sq);
        ctx.lineTo(hx + dirX * sq, hy);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (showSetSquare) {
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx, hy + dirY * cell * 2.2);
          ctx.lineTo(hx + dirX * cell * 1.6, hy);
          ctx.closePath();
          ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
          ctx.fill();
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        ctx.fillStyle = '#b45309';
        ctx.font = '700 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`h = ${formatVN(length)} cm`, (fx + hx) / 2 + 8, (fy + hy) / 2);

        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#d97706';
        ctx.fill();
        ctx.fillText('H', hx + 7, hy + 15);
      }

      metrics.sides.forEach((side) => {
        const mx = (toPxX(side.from.x) + toPxX(side.to.x)) / 2;
        const my = (toPxY(side.from.y) + toPxY(side.to.y)) / 2;
        const label = `${formatVN(side.length)} cm`;

        ctx.font = '700 12.5px "IBM Plex Mono", monospace';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fillRect(mx - tw / 2 - 5, my - 10, tw + 10, 18);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.fillText(label, mx, my + 4);
      });

      if (showAngles) {
        metrics.angles.forEach((ang, idx) => {
          const pt = shape.vertices[idx];
          const px = toPxX(pt.x);
          const py = toPxY(pt.y);
          ctx.fillStyle = ang.isRightAngle ? '#047857' : '#475569';
          ctx.font = '600 11.5px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${Math.round(ang.degrees)}°`, px, py + 22);
        });
      }
    }

    shape.vertices.forEach((pt, idx) => {
      const px = toPxX(pt.x);
      const py = toPxY(pt.y);
      const isHovered = hoveredVertex === idx;

      ctx.beginPath();
      ctx.arc(px, py, isHovered ? 10 : 8, 0, Math.PI * 2);
      ctx.fillStyle = isHovered ? '#0369a1' : '#0284c7';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(pt.label, px + 11, py - 9);
    });
  }, [labTab, shape, metrics, showAngles, showAltitude, showSetSquare, hoveredVertex]);

  const pointerToGrid = (e: React.PointerEvent<HTMLCanvasElement>): { gx: number; gy: number } => {
    const canvas = canvasRef.current!;
    const { rect, cell, originX, originY } = getCellMetrics(canvas);
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let gx = (px - originX) / cell;
    let gy = (originY - py) / cell;
    if (snapToGrid) {
      gx = Math.round(gx * 2) / 2;
      gy = Math.round(gy * 2) / 2;
    }
    gx = Math.max(0, Math.min(GRID_COLS, round2(gx)));
    gy = Math.max(0, Math.min(GRID_ROWS, round2(gy)));
    return { gx, gy };
  };

  const findVertexAtPointer = (e: React.PointerEvent<HTMLCanvasElement>): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const { rect, cell, originX, originY } = getCellMetrics(canvas);
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    for (let i = 0; i < shape.vertices.length; i++) {
      const vx = originX + shape.vertices[i].x * cell;
      const vy = originY - shape.vertices[i].y * cell;
      if (Math.hypot(px - vx, py - vy) <= 20) return i;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = findVertexAtPointer(e);
    if (hit !== null) {
      draggingIndexRef.current = hit;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIndexRef.current === null) {
      setHoveredVertex(findVertexAtPointer(e));
      return;
    }
    const idx = draggingIndexRef.current;
    const { gx, gy } = pointerToGrid(e);

    setShape((prev) => {
      const nextVerts: Point2D[] = prev.vertices.map((v) => ({ ...v }));
      if (prev.kind === 'circle' && idx === 0 && nextVerts.length === 2) {
        const dx = gx - nextVerts[0].x;
        const dy = gy - nextVerts[0].y;
        nextVerts[0].x = gx;
        nextVerts[0].y = gy;
        nextVerts[1].x = Math.max(0, Math.min(GRID_COLS, round2(nextVerts[1].x + dx)));
        nextVerts[1].y = Math.max(0, Math.min(GRID_ROWS, round2(nextVerts[1].y + dy)));
      } else {
        nextVerts[idx].x = gx;
        nextVerts[idx].y = gy;
      }
      return { ...prev, vertices: nextVerts };
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIndexRef.current !== null) {
      draggingIndexRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleParseWordProblem = async (textOverride?: string) => {
    problemVoice.stopListening();
    const textToParse = (textOverride ?? wordProblemInput).trim();
    if (!textToParse) return;
    setParsingText(true);
    setParseError('');
    try {
      const res = await fetch('/api/geometry/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemText: textToParse }),
      });
      const rawText = await res.text();
      let data: { error?: string; name?: string } & Partial<GeometryObject> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Máy chủ AI chưa sẵn sàng trên tên miền này. Vui lòng đồng bộ mã mới nhất và kiểm tra GEMINI_API_KEY.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể dựng hình từ đề bài.');
      setShape(data as GeometryObject);
      setCoachMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Đã dựng "${data.name}" lên vở ô ly! Con nhìn số đo trên hình và thử chọn công thức tính nhé.`,
          quickReplies: ['Công thức tính diện tích?', 'Đo giúp con các cạnh'],
        },
      ]);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.');
    } finally {
      setParsingText(false);
    }
  };

  const handleAskLabCoach = async (customText?: string) => {
    voice.stopListening();
    if (voice.autoSpeak) {
      voice.primeSpeech();
    }
    const q = (customText ?? coachInput).trim();
    if (!q || coachLoading) return;
    const nextHistory: LabCoachMessage[] = [...coachMessages, { role: 'user', text: q }];
    setCoachMessages(nextHistory);
    setCoachInput('');
    setCoachLoading(true);
    try {
      const canvasState = {
        shapeName: shape.name,
        shapeKind: shape.kind,
        vertices: shape.vertices,
        perimeterCm: metrics.perimeter,
        areaCm2: metrics.area,
        sides: metrics.sides.map((s) => ({ label: s.label, cm: s.length })),
        angles: metrics.angles.map((a) => ({ vertex: a.vertexLabel, deg: a.degrees })),
        altitudeCm: metrics.altitude?.length,
        radiusCm: metrics.radius,
        diameterCm: metrics.diameter,
        validationWarnings: metrics.validation.warnings,
      };
      const res = await fetch('/api/tutor/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          topicTitle: shape.name,
          topicCode: shape.topicId,
          problemText: shape.description,
          hintLevel: 1,
          canvasState,
        }),
      });
      const rawText = await res.text();
      let data: { error?: string; reply?: string; suggestedQuickReplies?: string[] } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Máy chủ Gia sư AI chưa sẵn sàng trên tên miền này. Hãy đồng bộ bản cập nhật mới nhất lên GitHub/Vercel và thêm GEMINI_API_KEY.');
      }
      if (!res.ok) throw new Error(data.error || 'Lỗi Gia sư AI.');
      const replyText = data.reply || 'Con thử nêu công thức hoặc số đo trên hình trước nhé!';
      const nextIndex = nextHistory.length;
      setCoachMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          quickReplies: Array.isArray(data.suggestedQuickReplies) ? data.suggestedQuickReplies : [],
        },
      ]);
      if (voice.autoSpeak) {
        voice.speakText(replyText, `lab-${nextIndex}`);
      }
    } catch (err) {
      setCoachMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Chưa thể kết nối Gia sư AI lúc này.',
        },
      ]);
    } finally {
      setCoachLoading(false);
    }
  };

  const handleDownloadSVG = () => {
    const svgText = buildGeometrySVG(shape);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `socratix-${shape.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      className={
        projectionMode
          ? 'fixed inset-0 z-50 bg-slate-50 overflow-y-auto px-8 py-6'
          : 'max-w-7xl mx-auto px-6 py-10'
      }
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-sm font-semibold text-emerald-700 mb-1">
            Phòng thí nghiệm Toán Lớp 5
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {labTab === 'plane2d' && 'Hình học 2D tương tác trên vở ô ly'}
            {labTab === 'diagram' && 'Vẽ sơ đồ AI cho bài toán nâng cao & đại lượng'}
            {labTab === 'motion' && 'Mô phỏng Toán Chuyển động đều'}
            {labTab === 'solid3d' && 'Hình hộp & Khai triển phẳng 3D'}
            {labTab === 'stats' && 'Biểu đồ quạt tròn & Vòng quay xác suất'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setProjectionMode((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
              projectionMode
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            {projectionMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {projectionMode ? 'Thoát trình chiếu' : 'Trình chiếu lớp'}
          </button>
          {labTab === 'plane2d' && (
            <>
              <button
                type="button"
                onClick={handleDownloadSVG}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Tải SVG
              </button>
              <button
                type="button"
                onClick={() => setShowExportPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" />
                JSON
              </button>
            </>
          )}
        </div>
      </div>

      {/* 5-Lab Interactive Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl border border-slate-200/80 mb-6 w-fit">
        {(
          [
            { id: 'plane2d', label: 'Hình phẳng 2D' },
            { id: 'diagram', label: 'Vẽ sơ đồ đề nâng cao' },
            { id: 'motion', label: 'Chuyển động đều' },
            { id: 'solid3d', label: 'Hình hộp & Thể tích' },
            { id: 'stats', label: 'Quạt tròn & Xác suất' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLabTab(tab.id)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              labTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {labTab === 'diagram' && (
        <AdvancedDiagramVisualizer
          onAskTutor={(prob, tId) => onAskFullTutor?.(prob, tId)}
        />
      )}

      {labTab === 'motion' && (
        <MotionSimulationLab onAskTutor={(prob, tId) => onAskFullTutor?.(prob, tId)} />
      )}

      {labTab === 'solid3d' && (
        <SolidBoxNetLab onAskTutor={(prob, tId) => onAskFullTutor?.(prob, tId)} />
      )}

      {labTab === 'stats' && (
        <StatsProbabilityLab onAskTutor={(prob, tId) => onAskFullTutor?.(prob, tId)} />
      )}

      {labTab === 'plane2d' && (
        <div>
          {/* Clean, Minimal Text-to-2D Converter Bar with Live Vietnamese Voice Input */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 space-y-2.5">
            {problemVoice.isListening && (
              <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-900 rounded-xl px-3.5 py-2 text-sm">
                <div className="flex items-center gap-2 font-semibold min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
                  <span className="truncate">
                    {problemVoice.listeningMode === 'recorder'
                      ? 'Đang thu giọng đọc đề... Nói xong ngừng 2 giây hoặc bấm Xong để chữ hiện ra!'
                      : 'Đang nghe con đọc đề bài... Chữ sẽ tự chạy vào ô bên dưới!'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={problemVoice.stopListening}
                  className="px-2.5 py-1 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shrink-0 cursor-pointer"
                >
                  {problemVoice.listeningMode === 'recorder' ? 'Xong' : 'Dừng'}
                </button>
              </div>
            )}

            {problemVoice.isTranscribing && (
              <div className="flex items-center gap-2 bg-[#EBF4FF] border border-[#BFDBFE] text-[#0F294A] rounded-xl px-3.5 py-2 text-sm font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-[#1E6FD9] shrink-0" />
                Đang chuyển lời đọc đề thành chữ...
              </div>
            )}

            {problemVoice.voiceError && (
              <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2 text-sm">
                <span>{problemVoice.voiceError}</span>
                <button
                  type="button"
                  onClick={problemVoice.clearVoiceError}
                  className="text-xs font-bold text-amber-800 hover:text-amber-950 shrink-0 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}

            <div className="flex flex-col md:flex-row gap-2.5">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {problemVoice.sttSupported && (
                  <button
                    type="button"
                    onClick={() => {
                      voice.stopListening();
                      voice.stopSpeaking();
                      problemVoice.toggleListening();
                    }}
                    disabled={parsingText || problemVoice.isTranscribing}
                    title={
                      problemVoice.isListening
                        ? 'Bấm để dừng ghi âm'
                        : 'Bấm để đọc đề bài bằng giọng nói tiếng Việt'
                    }
                    aria-label={problemVoice.isListening ? 'Dừng ghi âm đề bài' : 'Đọc đề bài bằng micro'}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      problemVoice.isListening
                        ? 'bg-red-600 hover:bg-red-700 text-white border-red-600 animate-pulse'
                        : 'bg-[#EBF4FF] hover:bg-sky-100 text-[#1E6FD9] border-[#BFDBFE]'
                    }`}
                  >
                    {problemVoice.isListening ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span>Dừng</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Nói đề</span>
                      </>
                    )}
                  </button>
                )}
                <input
                  type="text"
                  value={wordProblemInput}
                  onChange={(e) => setWordProblemInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleParseWordProblem();
                  }}
                  placeholder={
                    problemVoice.isListening
                      ? 'Đang nghe con đọc đề bài...'
                      : 'Nói hoặc nhập đề bài hình học (VD: Hình thang đáy 4 cm, 10 cm, cao 5 cm)...'
                  }
                  className="flex-1 min-w-0 px-4 py-2.5 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={parsingText || !wordProblemInput.trim()}
                onClick={() => handleParseWordProblem()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                {parsingText ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                Dựng hình từ đề
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-slate-500">Dựng nhanh:</span>
              {QUICK_PARSE_SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    problemVoice.stopListening();
                    setWordProblemInput(s.text);
                    handleParseWordProblem(s.text);
                  }}
                  className="font-semibold text-sky-700 hover:text-sky-900 underline underline-offset-4 cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>
            {parseError && (
              <p className="text-sm text-red-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {parseError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Canvas Stage */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  {Object.values(GEOMETRY_PRESETS).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setShape(preset)}
                      className={`px-3.5 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap ${
                        shape.id === preset.id
                          ? 'bg-sky-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                      }`}
                    >
                      {preset.name.replace('Hình ', '').replace(' ABC', '').replace(' ABCD', '').replace(' tâm O', '')}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShape(GEOMETRY_PRESETS[shape.id] || GEOMETRY_PRESETS.triangle_acute)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đặt lại
                </button>
              </div>

              <div className="relative w-full aspect-[16/10] bg-white rounded-xl border border-slate-200 overflow-hidden touch-none">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={() => setHoveredVertex(null)}
                  className={`w-full h-full block ${hoveredVertex !== null ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSnapToGrid((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                      snapToGrid
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <Grid className="w-4 h-4" />
                    Bắt lưới ô ly
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAltitude((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                      showAltitude
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <Ruler className="w-4 h-4" />
                    Đường cao
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSetSquare((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                      showSetSquare
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <TriangleRight className="w-4 h-4" />
                    Thước ê-ke
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAngles((v) => !v)}
                    className={`px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                      showAngles
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    Góc
                  </button>
                </div>
                <span className="text-sm text-slate-500">1 ô = 1 cm</span>
              </div>

              {showExportPanel && (
                <pre className="mt-4 text-xs font-mono bg-slate-900 text-slate-100 rounded-xl p-4 overflow-x-auto max-h-52">
                  {JSON.stringify(
                    {
                      name: shape.name,
                      kind: shape.kind,
                      verticesCm: shape.vertices,
                      perimeterCm: metrics.perimeter,
                      areaCm2: metrics.area,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>

            {/* Right 4 cols: Bold Clean Metrics + Friendly Socratic Coach */}
            <div className="lg:col-span-4 space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-slate-900">{shape.name}</h3>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
                    <div className="text-sm text-slate-500">Chu vi</div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                      {formatVN(metrics.perimeter)} <span className="text-sm font-medium text-slate-500">cm</span>
                    </div>
                  </div>
                  <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-4">
                    <div className="text-sm text-sky-800">Diện tích</div>
                    <div className="text-2xl font-extrabold font-mono tabular-nums text-sky-900 mt-1">
                      {formatVN(metrics.area)} <span className="text-sm font-medium text-sky-700">cm²</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 font-mono text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 tabular-nums leading-relaxed">
                  {metrics.formulaBreakdown}
                </div>

                {/* Compact Expandable Math Check */}
                <div className="mt-4 pt-3.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowValidationDetails((v) => !v)}
                    className="w-full flex items-center justify-between text-sm font-semibold"
                  >
                    <span className="flex items-center gap-1.5">
                      {metrics.validation.valid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-emerald-800">Ràng buộc toán học hợp lệ</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="text-amber-800">Lưu ý hình vẽ</span>
                        </>
                      )}
                    </span>
                    {showValidationDetails ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>
                  {(showValidationDetails || !metrics.validation.valid) && (
                    <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                      {metrics.validation.warnings.map((w, i) => (
                        <li key={`w-${i}`} className="text-amber-800 font-medium">• {w}</li>
                      ))}
                      {showValidationDetails &&
                        metrics.validation.checksPassed.map((c, i) => (
                          <li key={`c-${i}`}>• {c}</li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Connected Socratic Mini-Coach */}
              <div className="bg-white border-2 border-[#CFE4F7] rounded-2xl overflow-hidden shadow-[0_10px_24px_-12px_rgba(30,111,217,0.18)]">
                <div className="flex items-center justify-between gap-2 px-4 py-3.5 bg-gradient-to-r from-[#1E6FD9] to-[#268CE8] text-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/src/assets/images/mascot_socratix_owl_1798768933236.jpg"
                      alt="Gia sư cú Socratix"
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border-2 border-[#FDE047] shrink-0"
                    />
                    <div className="text-sm font-extrabold truncate">Hỏi Cú Socratix</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {voice.ttsSupported && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!voice.autoSpeak) voice.primeSpeech();
                          voice.setAutoSpeak((v) => !v);
                        }}
                        title={voice.autoSpeak ? 'Tắt chế độ tự động đọc' : 'Bật chế độ tự động đọc'}
                        aria-label={voice.autoSpeak ? 'Tắt loa tự động' : 'Bật loa tự động'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          voice.autoSpeak
                            ? 'bg-white/20 hover:bg-white/30 text-white border border-white/35'
                            : 'bg-slate-900/20 hover:bg-slate-900/30 text-sky-100 border border-white/20'
                        }`}
                      >
                        {voice.autoSpeak ? (
                          <Volume2 className={`w-3.5 h-3.5 ${voice.isSpeaking ? 'animate-pulse text-[#FDE047]' : ''}`} />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5" />
                        )}
                        <span>{voice.autoSpeak ? 'Loa' : 'Tắt'}</span>
                      </button>
                    )}
                    {onAskFullTutor && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskFullTutor(
                            `Quan sát ${shape.name} có ${metrics.formulaBreakdown}. Hãy gợi mở giúp con từng bước hiểu cách tính.`,
                            shape.topicId
                          )
                        }
                        className="text-sm font-bold text-[#FDE047] hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        Mở rộng →
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1 mb-3">
                    {coachMessages.map((msg, idx) => {
                      const msgKey = `lab-${idx}`;
                      const isLoadingThis = voice.isLoadingSpeech && voice.speakingMessageKey === msgKey;
                      const isReadingThis = voice.isSpeaking && voice.speakingMessageKey === msgKey;
                      return (
                        <div
                          key={idx}
                          className={`text-sm leading-relaxed rounded-xl p-3.5 ${
                            msg.role === 'user'
                              ? 'bg-[#1E6FD9] text-white ml-6'
                              : 'bg-[#F4FAFF] text-[#0F294A] border border-[#CFE4F7] mr-2'
                          }`}
                        >
                          <p>{msg.text}</p>
                          {msg.role === 'assistant' && voice.ttsSupported && (
                            <div className="mt-2 flex justify-end">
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
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                                  isReadingThis || isLoadingThis
                                    ? 'bg-[#1E6FD9] text-white'
                                    : 'text-[#1E6FD9] hover:bg-[#EBF4FF]'
                                }`}
                              >
                                {isLoadingThis ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    Đang tạo...
                                  </>
                                ) : isReadingThis ? (
                                  <>
                                    <Square className="w-2.5 h-2.5 fill-current" />
                                    Dừng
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
                          {msg.quickReplies && msg.quickReplies.length > 0 && idx === coachMessages.length - 1 && (
                            <div className="flex flex-wrap gap-2 mt-2.5">
                              {msg.quickReplies.map((qr, qIdx) => (
                                <button
                                  key={qIdx}
                                  type="button"
                                  onClick={() => handleAskLabCoach(qr)}
                                  className="text-left text-sm font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg px-3 py-1.5 transition-colors cursor-pointer"
                                >
                                  {qr}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {coachLoading && (
                      <div className="text-sm text-slate-500 flex items-center gap-2 px-1">
                        <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                        Đang xem số đo hình vẽ...
                      </div>
                    )}
                  </div>

                  {voice.isListening && (
                    <div className="mb-2 flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-900 rounded-xl px-3 py-2 text-xs font-semibold">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                        <span className="truncate">
                          {voice.listeningMode === 'recorder'
                            ? 'Đang thu giọng... Nói xong bấm Xong nhé!'
                            : 'Đang nghe trực tiếp...'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={voice.stopListening}
                        className="px-2 py-0.5 rounded bg-red-600 text-white shrink-0 cursor-pointer"
                      >
                        {voice.listeningMode === 'recorder' ? 'Xong' : 'Dừng'}
                      </button>
                    </div>
                  )}

                  {voice.isTranscribing && (
                    <div className="mb-2 flex items-center gap-1.5 bg-[#EBF4FF] border border-[#BFDBFE] text-[#0F294A] rounded-xl px-3 py-2 text-xs font-semibold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E6FD9]" />
                      Đang chuyển giọng nói thành chữ...
                    </div>
                  )}

                  {voice.voiceError && (
                    <div className="mb-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                      {voice.voiceError}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskLabCoach();
                    }}
                    className="flex gap-2"
                  >
                    {voice.sttSupported && (
                      <button
                        type="button"
                        onClick={() => {
                          problemVoice.stopListening();
                          voice.toggleListening();
                        }}
                        disabled={coachLoading || voice.isTranscribing}
                        aria-label={voice.isListening ? 'Dừng ghi âm' : 'Nói bằng micro'}
                        title={voice.isListening ? 'Dừng ghi âm' : 'Bấm để nói trực tiếp'}
                        className={`px-3 py-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                          voice.isListening
                            ? 'bg-red-600 hover:bg-red-700 text-white border-red-600 animate-pulse'
                            : 'bg-[#EBF4FF] hover:bg-sky-100 text-[#1E6FD9] border-[#BFDBFE]'
                        }`}
                      >
                        {voice.isListening ? (
                          <Square className="w-4 h-4 fill-current" />
                        ) : (
                          <Mic className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <input
                      type="text"
                      value={coachInput}
                      onChange={(e) => setCoachInput(e.target.value)}
                      placeholder={voice.isListening ? 'Đang nghe con nói...' : 'Nói hoặc gõ câu hỏi...'}
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={coachLoading || !coachInput.trim()}
                      className="px-3.5 py-2.5 bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 text-white rounded-xl transition-colors shrink-0 cursor-pointer"
                      aria-label="Gửi câu hỏi"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
