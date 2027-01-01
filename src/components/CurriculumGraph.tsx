import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, MessageCircleQuestion, AlertCircle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  GRADE5_CURRICULUM,
  STRANDS,
  TEXTBOOKS,
  StrandId,
  TextbookId,
  CurriculumNode,
  getStrandInfo,
} from '../data/grade5Curriculum';

interface CurriculumGraphProps {
  selectedTopicId: string;
  onSelectTopic: (topicId: string) => void;
  onOpenInLab: (topic: CurriculumNode) => void;
  onOpenInTutor: (topic: CurriculumNode) => void;
  masteryMap: Record<string, number>;
}

export const CurriculumGraph: React.FC<CurriculumGraphProps> = ({
  selectedTopicId,
  onSelectTopic,
  onOpenInLab,
  onOpenInTutor,
  masteryMap,
}) => {
  const [activeStrand, setActiveStrand] = useState<'all' | StrandId>('all');
  const [textbook, setTextbook] = useState<TextbookId>('ket_noi');
  const [showObjectives, setShowObjectives] = useState(false);

  const selectedNode = useMemo(
    () => GRADE5_CURRICULUM.find((n) => n.id === selectedTopicId) || GRADE5_CURRICULUM[4],
    [selectedTopicId]
  );

  const prerequisiteSet = useMemo(() => new Set(selectedNode.prerequisites), [selectedNode]);
  const dependentSet = useMemo(
    () =>
      new Set(
        GRADE5_CURRICULUM.filter((n) => n.prerequisites.includes(selectedNode.id)).map((n) => n.id)
      ),
    [selectedNode]
  );

  const edges = useMemo(() => {
    const list: { from: CurriculumNode; to: CurriculumNode; highlighted: boolean }[] = [];
    for (const node of GRADE5_CURRICULUM) {
      for (const preId of node.prerequisites) {
        const pre = GRADE5_CURRICULUM.find((p) => p.id === preId);
        if (!pre) continue;
        const highlighted = node.id === selectedNode.id || pre.id === selectedNode.id;
        list.push({ from: pre, to: node, highlighted });
      }
    }
    return list;
  }, [selectedNode.id]);

  const difficultyLabel: Record<CurriculumNode['difficulty'], string> = {
    co_ban: 'Cơ bản',
    trung_binh: 'Thông hiểu',
    nang_cao: 'Vận dụng',
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-7">
        <div>
          <p className="text-sm font-semibold text-sky-700 mb-1">
            Toán Lớp 5 · CT GDPT 2018
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Sơ đồ cây kiến thức 4 mạch Lớp 5
          </h2>
          <p className="text-[15px] text-slate-600 mt-1.5">
            Chạm vào từng ô chuyên đề để xem công thức và mở ngay Phòng lab hoặc Gia sư AI.
          </p>
        </div>

        {/* Textbook segmented control */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0">
          {TEXTBOOKS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTextbook(tb.id)}
              className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                textbook === tb.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tb.name}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Strands interactive filter tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setActiveStrand('all')}
          className={`px-4 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
            activeStrand === 'all'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
          }`}
        >
          Tất cả ({GRADE5_CURRICULUM.length})
        </button>
        {STRANDS.map((strand) => {
          const isActive = activeStrand === strand.id;
          return (
            <button
              key={strand.id}
              type="button"
              onClick={() => setActiveStrand(strand.id)}
              className={`px-4 py-2 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {strand.shortName}
            </button>
          );
        })}
      </div>

      {/* Two-zone Knowledge Graph + Clean Topic Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Interactive Knowledge Graph SVG */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Lộ trình từ dễ đến khó · {TEXTBOOKS.find((t) => t.id === textbook)?.name}
            </h3>
            <span className="text-sm text-slate-500">
              Mũi tên: Kiến thức nền → Nâng cao
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 1080 420"
              className="w-full min-w-[780px] h-auto select-none"
              role="img"
              aria-label="Sơ đồ cây kiến thức Toán Lớp 5 CT GDPT 2018"
            >
              <defs>
                <marker
                  id="arrow-muted"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#cbd5e1" />
                </marker>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
                </marker>
              </defs>

              <text x="16" y="30" fontSize="13" fontWeight="700" fill="#0369a1">
                01. Số và phép tính
              </text>
              <line x1="16" y1="145" x2="1064" y2="145" stroke="#f1f5f9" strokeWidth="1.5" />
              <text x="16" y="166" fontSize="13" fontWeight="700" fill="#047857">
                02. Hình học và đo lường
              </text>
              <line x1="16" y1="278" x2="1064" y2="278" stroke="#f1f5f9" strokeWidth="1.5" />
              <text x="16" y="298" fontSize="13" fontWeight="700" fill="#b45309">
                03. Thống kê &amp; Xác suất · 04. Thực hành
              </text>

              {edges.map(({ from, to, highlighted }) => {
                const dimmed =
                  activeStrand !== 'all' &&
                  from.strand !== activeStrand &&
                  to.strand !== activeStrand;
                const x1 = from.graphPos.x + 84;
                const y1 = from.graphPos.y;
                const x2 = to.graphPos.x - 86;
                const y2 = to.graphPos.y;
                const mx = (x1 + x2) / 2;
                const pathD = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
                return (
                  <path
                    key={`${from.id}-${to.id}`}
                    d={pathD}
                    fill="none"
                    stroke={highlighted ? '#0284c7' : '#cbd5e1'}
                    strokeWidth={highlighted ? 2.5 : 1.5}
                    opacity={dimmed ? 0.2 : highlighted ? 1 : 0.75}
                    markerEnd={highlighted ? 'url(#arrow-active)' : 'url(#arrow-muted)'}
                  />
                );
              })}

              {GRADE5_CURRICULUM.map((node) => {
                const strand = getStrandInfo(node.strand);
                const isSelected = node.id === selectedNode.id;
                const isPrereq = prerequisiteSet.has(node.id);
                const isNext = dependentSet.has(node.id);
                const isFilteredOut = activeStrand !== 'all' && node.strand !== activeStrand;
                const mastery = masteryMap[node.id] ?? 78;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.graphPos.x - 84}, ${node.graphPos.y - 32})`}
                    onClick={() => onSelectTopic(node.id)}
                    className="cursor-pointer"
                    opacity={isFilteredOut ? 0.25 : 1}
                  >
                    <rect
                      width="168"
                      height="64"
                      rx="14"
                      fill={isSelected ? '#f0f9ff' : '#ffffff'}
                      stroke={
                        isSelected
                          ? '#0284c7'
                          : isPrereq
                            ? '#059669'
                            : isNext
                              ? '#d97706'
                              : '#e2e8f0'
                      }
                      strokeWidth={isSelected ? 2.5 : isPrereq || isNext ? 2 : 1.25}
                    />
                    <rect x="12" y="8" width="32" height="3.5" rx="2" fill={strand.accentHex} />
                    <text
                      x="156"
                      y="18"
                      textAnchor="end"
                      fontSize="11.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="700"
                      fill={mastery < 65 ? '#b45309' : '#047857'}
                    >
                      {mastery}%
                    </text>
                    <text x="12" y="36" fontSize="13.5" fontWeight="700" fill="#0f172a">
                      {node.shortTitle}
                    </text>
                    <text x="12" y="53" fontSize="11" fill="#64748b">
                      {node.textbookWeeks[textbook]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right 4 cols: Spacious, Easy-to-Read Topic Card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <div className="text-sm text-slate-500 flex flex-wrap items-center gap-1.5 mb-1.5">
              <span className="font-semibold text-sky-700">{getStrandInfo(selectedNode.strand).shortName}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedNode.textbookWeeks[textbook]}</span>
              <span aria-hidden="true">·</span>
              <span>{difficultyLabel[selectedNode.difficulty]}</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 leading-snug">
              {selectedNode.title}
            </h3>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900 mb-2">Công thức cần nhớ</h4>
            <div className="space-y-2">
              {selectedNode.keyFormulas.map((f, idx) => (
                <div
                  key={idx}
                  className="font-mono text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 tabular-nums"
                >
                  {f}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-sm font-bold text-amber-800 mb-1.5 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              Lỗi học sinh hay nhầm
            </h4>
            <p className="text-sm text-slate-600 leading-relaxed">{selectedNode.commonMistake}</p>
          </div>

          {/* Progressive Disclosure for Teacher Syllabus Objectives */}
          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowObjectives((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-semibold text-slate-700 hover:text-slate-900"
            >
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-sky-700" />
                Yêu cầu cần đạt (CT GDPT 2018)
              </span>
              {showObjectives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showObjectives && (
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                {selectedNode.objectives.map((obj, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onOpenInTutor(selectedNode)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors"
            >
              <MessageCircleQuestion className="w-4 h-4" />
              Luyện cùng Gia sư AI
            </button>
            {selectedNode.geometryPresetId && (
              <button
                type="button"
                onClick={() => onOpenInLab(selectedNode)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors"
              >
                <Compass className="w-4 h-4 text-emerald-700" />
                Thực hành trên Phòng lab 2D
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
