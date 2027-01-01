import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Wand2,
  Loader2,
  AlertTriangle,
  Download,
  Sparkles,
  Layers,
  Eye,
  Lightbulb,
  Mic,
  Square,
  Volume2,
  MessageSquare,
} from 'lucide-react';
import {
  ADVANCED_DIAGRAM_PRESETS,
  DiagramShapeItem,
  MathDiagramSpec,
} from '../types/mathDiagram';
import { useVietnameseVoice } from '../hooks/useVietnameseVoice';

const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|none|transparent|rgba?\([\d.,\s]+\))$/;

function safeColor(color: string | undefined, fallback: string): string {
  if (!color || !SAFE_COLOR_RE.test(color.trim())) return fallback;
  return color.trim();
}

function clampCoord(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

interface MathDiagramCanvasProps {
  spec: MathDiagramSpec;
  highlightedLayers: Set<string> | null;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const MathDiagramCanvas: React.FC<MathDiagramCanvasProps> = ({
  spec,
  highlightedLayers,
  svgRef,
}) => {
  const uid = useId().replace(/:/g, '');
  const arrowEndId = `arr-end-${uid}`;
  const arrowStartId = `arr-start-${uid}`;
  const gridId = `grid-${uid}`;

  const isHighlighted = (shape: DiagramShapeItem): boolean => {
    if (!highlightedLayers || highlightedLayers.size === 0) return true;
    if (!shape.layerId) return true;
    if (shape.kind === 'point') return true;
    return highlightedLayers.has(shape.layerId);
  };

  return (
    <div className="relative w-full aspect-[16/10] bg-white rounded-xl border-2 border-[#CFE4F7] overflow-hidden shadow-xs">
      <svg
        ref={svgRef}
        viewBox="0 0 640 400"
        className="w-full h-full block select-none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={spec.title}
      >
        <defs>
          <pattern id={gridId} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E2EFFB" strokeWidth="1" />
          </pattern>
          <marker
            id={arrowEndId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
          </marker>
          <marker
            id={arrowStartId}
            viewBox="0 0 10 10"
            refX="2"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 10 1 L 0 5 L 10 9 z" fill="context-stroke" />
          </marker>
        </defs>

        {/* Notebook grid paper background */}
        <rect x="0" y="0" width="640" height="400" fill="#FFFFFF" />
        <rect x="0" y="0" width="640" height="400" fill={`url(#${gridId})`} />

        {/* Render each validated diagram primitive */}
        {Array.isArray(spec.shapes) &&
          spec.shapes.map((shape, idx) => {
            const active = isHighlighted(shape);
            const groupOpacity = active ? shape.opacity ?? 1 : 0.2;

            if (shape.kind === 'rect') {
              const x = clampCoord(shape.x, 10, 620, 120);
              const y = clampCoord(shape.y, 10, 380, 70);
              const w = clampCoord(shape.width, 4, 620, 200);
              const h = clampCoord(shape.height, 4, 380, 120);
              const fill = safeColor(shape.fill, '#E0F2FE');
              const stroke = safeColor(shape.stroke, '#1E6FD9');
              const cx = x + w / 2;
              const cy = y + h / 2;
              const isNarrowVert = w <= 46 && h >= 90;

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={2}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={active && highlightedLayers ? 2.6 : 2}
                    strokeDasharray={shape.dashed ? '6 4' : undefined}
                  />
                  {shape.label && (
                    <text
                      x={cx}
                      y={shape.sublabel ? cy - 6 : cy + 4}
                      textAnchor="middle"
                      fontSize={w < 44 || h < 34 ? 11 : 13}
                      fontWeight="700"
                      fill="#0F294A"
                      transform={isNarrowVert ? `rotate(-90 ${cx} ${cy})` : undefined}
                    >
                      {shape.label}
                    </text>
                  )}
                  {shape.sublabel && !isNarrowVert && (
                    <text
                      x={cx}
                      y={cy + 13}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight="600"
                      fill="#334155"
                    >
                      {shape.sublabel}
                    </text>
                  )}
                </g>
              );
            }

            if (shape.kind === 'polygon' && Array.isArray(shape.points) && shape.points.length >= 3) {
              const pts = shape.points.map((p) => ({
                x: clampCoord(p.x, 10, 630, 100),
                y: clampCoord(p.y, 10, 390, 100),
              }));
              const ptsStr = pts.map((p) => `${p.x},${p.y}`).join(' ');
              const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
              const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  <polygon
                    points={ptsStr}
                    fill={safeColor(shape.fill, '#FEF08A')}
                    stroke={safeColor(shape.stroke, '#1E6FD9')}
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                    strokeDasharray={shape.dashed ? '6 4' : undefined}
                  />
                  {shape.label && (
                    <text
                      x={cx}
                      y={cy + 4}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight="700"
                      fill="#0F294A"
                    >
                      {shape.label}
                    </text>
                  )}
                </g>
              );
            }

            if (shape.kind === 'circle') {
              const cx = clampCoord(shape.cx, 20, 620, 320);
              const cy = clampCoord(shape.cy, 20, 380, 200);
              const r = clampCoord(shape.r, 8, 175, 55);

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={safeColor(shape.fill, '#FEF08A')}
                    stroke={safeColor(shape.stroke, '#D97706')}
                    strokeWidth={2.4}
                    strokeDasharray={shape.dashed ? '6 4' : undefined}
                  />
                  {shape.label && (
                    <text
                      x={cx}
                      y={cy - (r > 38 ? 10 : -4)}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight="700"
                      fill="#0F294A"
                    >
                      {shape.label}
                    </text>
                  )}
                </g>
              );
            }

            if (shape.kind === 'line') {
              const x1 = clampCoord(shape.x1, 10, 630, 100);
              const y1 = clampCoord(shape.y1, 10, 390, 200);
              const x2 = clampCoord(shape.x2, 10, 630, 500);
              const y2 = clampCoord(shape.y2, 10, 390, 200);
              const stroke = safeColor(shape.stroke, '#1E6FD9');
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={stroke}
                    strokeWidth={2.4}
                    strokeDasharray={shape.dashed ? '6 4' : undefined}
                    markerStart={shape.arrowStart ? `url(#${arrowStartId})` : undefined}
                    markerEnd={shape.arrowEnd ? `url(#${arrowEndId})` : undefined}
                  />
                  {shape.label && (
                    <g>
                      <rect
                        x={mx - Math.max(30, shape.label.length * 4.2)}
                        y={my - 24}
                        width={Math.max(60, shape.label.length * 8.4)}
                        height={20}
                        rx={6}
                        fill="#FFFFFF"
                        fillOpacity={0.94}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                      <text
                        x={mx}
                        y={my - 10}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight="700"
                        fill={stroke}
                      >
                        {shape.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            if (shape.kind === 'dimension') {
              const x1 = clampCoord(shape.x1, 14, 626, 120);
              const y1 = clampCoord(shape.y1, 14, 386, 44);
              const x2 = clampCoord(shape.x2, 14, 626, 520);
              const y2 = clampCoord(shape.y2, 14, 386, 44);
              const color = safeColor(shape.stroke || (shape as { color?: string }).color, '#1E6FD9');
              const isVertical = Math.abs(x2 - x1) < Math.abs(y2 - y1);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              const lbl = shape.label || '';
              const pillW = Math.max(46, lbl.length * 7.6 + 14);

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  {/* End ticks */}
                  {isVertical ? (
                    <>
                      <line x1={x1 - 6} y1={y1} x2={x1 + 6} y2={y1} stroke={color} strokeWidth={1.8} />
                      <line x1={x2 - 6} y1={y2} x2={x2 + 6} y2={y2} stroke={color} strokeWidth={1.8} />
                    </>
                  ) : (
                    <>
                      <line x1={x1} y1={y1 - 6} x2={x1} y2={y1 + 6} stroke={color} strokeWidth={1.8} />
                      <line x1={x2} y1={y2 - 6} x2={x2} y2={y2 + 6} stroke={color} strokeWidth={1.8} />
                    </>
                  )}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth={1.8}
                    markerStart={`url(#${arrowStartId})`}
                    markerEnd={`url(#${arrowEndId})`}
                  />
                  {lbl && (
                    <g>
                      <rect
                        x={mx - pillW / 2}
                        y={my - 11}
                        width={pillW}
                        height={22}
                        rx={6}
                        fill="#FFFFFF"
                        fillOpacity={0.96}
                        stroke={color}
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                      <text
                        x={mx}
                        y={my + 4}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight="700"
                        fill={color}
                      >
                        {lbl}
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            if (shape.kind === 'bar') {
              const x = clampCoord(shape.x, 90, 540, 150);
              const y = clampCoord(shape.y, 30, 340, 120);
              const w = clampCoord(shape.width, 40, 440, 260);
              const h = clampCoord(shape.height, 26, 70, 44);
              const segments = Math.max(1, Math.min(12, Math.round(shape.segments || 1)));
              const segW = w / segments;
              const fill = safeColor(shape.fill, '#BFDBFE');
              const stroke = safeColor(shape.stroke, '#1E6FD9');

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  {shape.label && (
                    <text
                      x={x - 12}
                      y={y + h / 2 + 5}
                      textAnchor="end"
                      fontSize={13}
                      fontWeight="700"
                      fill="#0F294A"
                    >
                      {shape.label}
                    </text>
                  )}
                  <rect x={x} y={y} width={w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={2.2} />
                  {Array.from({ length: segments - 1 }).map((_, sIdx) => (
                    <line
                      key={sIdx}
                      x1={x + (sIdx + 1) * segW}
                      y1={y}
                      x2={x + (sIdx + 1) * segW}
                      y2={y + h}
                      stroke={stroke}
                      strokeWidth={1.6}
                      strokeDasharray="4 3"
                    />
                  ))}
                  {Array.from({ length: segments }).map((_, sIdx) => (
                    <text
                      key={`n-${sIdx}`}
                      x={x + sIdx * segW + segW / 2}
                      y={y + h / 2 + 4}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight="700"
                      fill="#0F294A"
                    >
                      1 phần
                    </text>
                  ))}
                  {shape.valueLabel && (
                    <text
                      x={x + w + 10}
                      y={y + h / 2 + 5}
                      textAnchor="start"
                      fontSize={12.5}
                      fontWeight="700"
                      fill={stroke}
                    >
                      {shape.valueLabel}
                    </text>
                  )}
                </g>
              );
            }

            if (shape.kind === 'point') {
              const x = clampCoord(shape.x, 12, 628, 120);
              const y = clampCoord(shape.y, 12, 388, 120);
              const dx = shape.dx ?? 10;
              const dy = shape.dy ?? -8;

              return (
                <g key={idx} opacity={groupOpacity}>
                  <circle cx={x} cy={y} r={4.5} fill="#1E6FD9" stroke="#FFFFFF" strokeWidth={2} />
                  {shape.label && (
                    <text
                      x={x + dx}
                      y={y + dy}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight="800"
                      fill="#0F294A"
                    >
                      {shape.label}
                    </text>
                  )}
                </g>
              );
            }

            if (shape.kind === 'badge') {
              const x = clampCoord(shape.x, 90, 550, 320);
              const y = clampCoord(shape.y, 24, 376, 320);
              const text = shape.label || (shape as { text?: string }).text || '';
              if (!text) return null;
              const pillW = Math.min(440, Math.max(100, text.length * 7.2 + 22));
              const fill = safeColor(shape.fill, '#FFF1F2');
              const stroke = safeColor(shape.stroke, '#E11D48');

              return (
                <g key={idx} opacity={groupOpacity} style={{ transition: 'opacity 220ms ease' }}>
                  <rect
                    x={x - pillW / 2}
                    y={y - 14}
                    width={pillW}
                    height={28}
                    rx={8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={1.6}
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight="700"
                    fill="#0F294A"
                  >
                    {text}
                  </text>
                </g>
              );
            }

            return null;
          })}
      </svg>
    </div>
  );
};

interface AdvancedDiagramVisualizerProps {
  onAskTutor?: (problemText: string, topicId: string) => void;
  initialProblemText?: string;
}

export const AdvancedDiagramVisualizer: React.FC<AdvancedDiagramVisualizerProps> = ({
  onAskTutor,
  initialProblemText,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(ADVANCED_DIAGRAM_PRESETS[0].id);
  const [problemInput, setProblemInput] = useState<string>(
    initialProblemText || ADVANCED_DIAGRAM_PRESETS[0].problemText
  );
  const [diagram, setDiagram] = useState<MathDiagramSpec>(ADVANCED_DIAGRAM_PRESETS[0].diagram);
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [soloLayerId, setSoloLayerId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const problemInputRef = useRef(problemInput);
  useEffect(() => {
    problemInputRef.current = problemInput;
  }, [problemInput]);

  const voice = useVietnameseVoice({
    onTranscriptUpdate: (fullText) => setProblemInput(fullText),
    getCurrentInput: () => problemInputRef.current,
  });

  const highlightedLayers: Set<string> | null = (() => {
    if (soloLayerId) return new Set([soloLayerId]);
    if (activeStepIdx !== null && diagram.steps[activeStepIdx]) {
      return new Set(diagram.steps[activeStepIdx].highlightLayerIds);
    }
    return null;
  })();

  const handleSelectPreset = (presetId: string) => {
    const preset = ADVANCED_DIAGRAM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    voice.stopListening();
    voice.stopSpeaking();
    setSelectedPresetId(preset.id);
    setProblemInput(preset.problemText);
    setDiagram(preset.diagram);
    setActiveStepIdx(null);
    setSoloLayerId(null);
    setErrorMsg('');
  };

  const handleGenerateDiagram = async () => {
    voice.stopListening();
    const text = problemInput.trim();
    if (text.length < 8) {
      setErrorMsg('Con hãy nhập hoặc đọc đề bài toán rõ ràng hơn nhé!');
      return;
    }

    // Fast path: if text matches a built-in preset verbatim, show instant crisp diagram
    const exactPreset = ADVANCED_DIAGRAM_PRESETS.find(
      (p) => p.problemText.trim() === text
    );
    if (exactPreset) {
      setDiagram(exactPreset.diagram);
      setActiveStepIdx(null);
      setSoloLayerId(null);
      setErrorMsg('');
      return;
    }

    setGenerating(true);
    setErrorMsg('');
    setSelectedPresetId('');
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
        throw new Error('Máy chủ vẽ sơ đồ AI chưa sẵn sàng. Hãy đồng bộ bản mới nhất lên GitHub/Vercel và kiểm tra GEMINI_API_KEY.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể vẽ sơ đồ cho đề bài này.');
      if (!Array.isArray(data.shapes) || data.shapes.length === 0) {
        throw new Error('AI chưa trích xuất được hình vẽ rõ ràng. Con thử ghi đầy đủ số đo hơn nhé!');
      }
      setDiagram(data as MathDiagramSpec);
      setActiveStepIdx(null);
      setSoloLayerId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi vẽ sơ đồ minh họa.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadSVG = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `socratix-so-do-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Problem Composer + Presets + Live Micro */}
      <div className="bg-white border-2 border-[#CFE4F7] rounded-2xl p-5 space-y-4 shadow-[0_10px_24px_-14px_rgba(30,111,217,0.16)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F294A] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#1E6FD9]" />
              Vẽ sơ đồ minh họa cho mọi bài toán có lời văn nâng cao
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Hỗ trợ hình ghép &amp; cắt khoét (con đường cắt nhau, bồn hoa), sơ đồ đoạn thẳng (tổng–tỉ, hiệu–tỉ), tỉ số phần trăm, thể tích và chuyển động.
            </p>
          </div>
        </div>

        {/* Preset Quick Examples (Preset #1 = User's exact crossroads garden problem!) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500 mr-1">
            Bài mẫu hay gặp:
          </span>
          {ADVANCED_DIAGRAM_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                selectedPresetId === preset.id
                  ? 'bg-[#1E6FD9] text-white border-[#1E6FD9]'
                  : 'bg-[#F4FAFF] text-[#0F294A] border-[#CFE4F7] hover:bg-[#EBF4FF]'
              }`}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>

        {/* Voice banners */}
        {voice.isListening && (
          <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 text-red-900 rounded-xl px-3.5 py-2 text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
              {voice.listeningMode === 'recorder'
                ? 'Đang thu giọng đọc đề... Nói xong ngừng 2 giây hoặc bấm Xong để chữ hiện ra!'
                : 'Đang nghe con đọc đề bài... Chữ sẽ tự chạy vào ô bên dưới!'}
            </span>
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
          <div className="flex items-center gap-2 bg-[#EBF4FF] border border-[#BFDBFE] text-[#0F294A] rounded-xl px-3.5 py-2 text-sm font-semibold">
            <Loader2 className="w-4 h-4 animate-spin text-[#1E6FD9] shrink-0" />
            Đang chuyển lời đọc đề thành chữ...
          </div>
        )}

        {voice.voiceError && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2 text-sm">
            <span>{voice.voiceError}</span>
            <button
              type="button"
              onClick={voice.clearVoiceError}
              className="text-xs font-bold text-amber-800 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Problem Input + Voice + Draw CTA */}
        <div className="space-y-2.5">
          <textarea
            rows={4}
            value={problemInput}
            onChange={(e) => {
              setProblemInput(e.target.value);
              setSelectedPresetId('');
            }}
            placeholder="Dán hoặc bấm Micro để đọc bất kỳ bài toán có lời văn nào (hình học nâng cao, tổng–tỉ, tỉ số phần trăm, bể nước...)..."
            className="w-full px-4 py-3 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {voice.sttSupported && (
                <button
                  type="button"
                  onClick={voice.toggleListening}
                  disabled={generating || voice.isTranscribing}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                    voice.isListening
                      ? 'bg-red-600 hover:bg-red-700 text-white border-red-600 animate-pulse'
                      : 'bg-[#EBF4FF] hover:bg-sky-100 text-[#1E6FD9] border-[#BFDBFE]'
                  }`}
                >
                  {voice.isListening ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      Dừng nói
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      Đọc đề bằng Micro
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={generating || !problemInput.trim()}
                onClick={handleGenerateDiagram}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    AI đang dựng hình...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    Vẽ sơ đồ minh họa AI
                  </>
                )}
              </button>
            </div>

            {onAskTutor && (
              <button
                type="button"
                onClick={() => onAskTutor(problemInput, 'g5-hh-04')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-[#0F294A] bg-[#FEF08A] hover:bg-[#FDE047] rounded-xl transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Hỏi Cô Socratix bài này →
              </button>
            )}
          </div>

          {errorMsg && (
            <p className="text-sm text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </p>
          )}
        </div>
      </div>

      {/* Main Stage: Left 7 cols Crisp SVG Diagram + Right 5 cols Interactive Step Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h4 className="text-lg font-extrabold text-[#0F294A]">{diagram.title}</h4>
              <p className="text-sm text-slate-600 mt-0.5">{diagram.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(activeStepIdx !== null || soloLayerId !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveStepIdx(null);
                    setSoloLayerId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1E6FD9] bg-[#EBF4FF] hover:bg-sky-100 rounded-lg cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Xem toàn hình
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadSVG}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải SVG
              </button>
            </div>
          </div>

          <MathDiagramCanvas
            spec={diagram}
            highlightedLayers={highlightedLayers}
            svgRef={svgRef}
          />

          {/* Interactive Color-Coded Legend (click any part to spotlight it!) */}
          {diagram.legend && diagram.legend.length > 0 && (
            <div className="pt-2">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#1E6FD9]" />
                Chạm vào từng phần để làm nổi bật trên hình:
              </div>
              <div className="flex flex-wrap gap-2">
                {diagram.legend.map((item) => {
                  const isSolo = soloLayerId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveStepIdx(null);
                        setSoloLayerId(isSolo ? null : item.id);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        isSolo
                          ? 'bg-[#0F294A] text-white border-[#0F294A]'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-[#1E6FD9]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                        style={{ backgroundColor: safeColor(item.color, '#BAE6FD') }}
                      />
                      <span>{item.label}</span>
                      {item.note && (
                        <span className={isSolo ? 'text-sky-200 font-normal' : 'text-slate-500 font-normal'}>
                          · {item.note}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right 5 cols: Step-by-step Socratic Breakdown (no spoiled final answer!) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border-2 border-[#CFE4F7] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-extrabold text-[#0F294A]">
                Phân tích từng bước theo hình vẽ
              </h4>
              <span className="text-xs font-bold text-[#1E6FD9] bg-[#EBF4FF] px-2.5 py-1 rounded-lg">
                Gợi mở Socratic
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Bấm vào từng bước bên dưới để hình tự động làm nổi bật đúng phần cần quan sát.
            </p>

            <div className="space-y-2.5">
              {diagram.steps.map((step, sIdx) => {
                const isSelected = activeStepIdx === sIdx;
                const stepKey = `diag-step-${sIdx}`;
                const isReading = voice.isSpeaking && voice.speakingMessageKey === stepKey;
                const isLoading = voice.isLoadingSpeech && voice.speakingMessageKey === stepKey;

                return (
                  <div
                    key={sIdx}
                    onClick={() => {
                      setSoloLayerId(null);
                      setActiveStepIdx(isSelected ? null : sIdx);
                    }}
                    className={`rounded-xl border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#F4FAFF] border-[#1E6FD9] ring-2 ring-[#1E6FD9]/15'
                        : 'bg-slate-50/70 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-extrabold text-[#0F294A]">{step.title}</div>
                      {voice.ttsSupported && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isReading || isLoading) {
                              voice.stopSpeaking();
                            } else {
                              voice.primeSpeech();
                              void voice.speakText(
                                `${step.title}. ${step.explanation} ${step.socraticQuestion}`,
                                stepKey
                              );
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold shrink-0 cursor-pointer ${
                            isReading || isLoading
                              ? 'bg-[#1E6FD9] text-white'
                              : 'text-[#1E6FD9] hover:bg-[#EBF4FF]'
                          }`}
                        >
                          {isLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isReading ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isLoading ? 'Tạo...' : isReading ? 'Dừng' : 'Nghe'}</span>
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{step.explanation}</p>
                    <div className="mt-2 pt-2 border-t border-sky-200/70 text-sm font-semibold text-[#1E6FD9]">
                      Câu hỏi gợi mở: {step.socraticQuestion}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {diagram.keyTip && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950 leading-relaxed">
                <strong className="font-extrabold">Mẹo tư duy Lớp 5: </strong>
                {diagram.keyTip}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
