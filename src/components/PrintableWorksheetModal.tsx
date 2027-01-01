import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { GeneratedMaterialPack, GeneratedMaterialQuestion } from './SocraticTutorStudio';
import { formatVN } from '../utils/geometryMath';

function MiniQuestionDiagram({ q }: { q: GeneratedMaterialQuestion }) {
  if (!q.geometryType || q.geometryType === 'none') return null;

  if (q.geometryType === 'triangle') {
    const a = q.dimA || 8;
    const h = q.dimH || 5;
    return (
      <svg viewBox="0 0 220 115" className="w-52 h-28 border border-slate-200 rounded-lg bg-white shrink-0">
        <polygon points="30,92 190,92 92,22" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
        <line x1="92" y1="22" x2="92" y2="92" stroke="#b45309" strokeWidth="1.6" strokeDasharray="4 3" />
        <rect x="92" y="84" width="8" height="8" fill="none" stroke="#b45309" strokeWidth="1.2" />
        <text x="110" y="108" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
          a = {formatVN(a)}
        </text>
        <text x="100" y="60" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#b45309">
          h = {formatVN(h)}
        </text>
      </svg>
    );
  }

  if (q.geometryType === 'trapezoid') {
    const a = q.dimA || 8;
    const b = q.dimB || 4;
    const h = q.dimH || 5;
    return (
      <svg viewBox="0 0 220 115" className="w-52 h-28 border border-slate-200 rounded-lg bg-white shrink-0">
        <polygon points="32,92 188,92 156,28 64,28" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
        <line x1="64" y1="28" x2="64" y2="92" stroke="#b45309" strokeWidth="1.6" strokeDasharray="4 3" />
        <rect x="64" y="84" width="8" height="8" fill="none" stroke="#b45309" strokeWidth="1.2" />
        <text x="110" y="21" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
          b = {formatVN(b)}
        </text>
        <text x="110" y="108" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
          a = {formatVN(a)}
        </text>
        <text x="72" y="64" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#b45309">
          h = {formatVN(h)}
        </text>
      </svg>
    );
  }

  if (q.geometryType === 'circle') {
    const r = q.dimR || 3;
    return (
      <svg viewBox="0 0 220 115" className="w-52 h-28 border border-slate-200 rounded-lg bg-white shrink-0">
        <circle cx="110" cy="58" r="40" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
        <circle cx="110" cy="58" r="2.5" fill="#0369a1" />
        <line x1="110" y1="58" x2="150" y2="58" stroke="#047857" strokeWidth="1.8" strokeDasharray="4 3" />
        <text x="130" y="51" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#047857">
          r = {formatVN(r)}
        </text>
      </svg>
    );
  }

  const a = q.dimA || 8;
  const b = q.dimB || 5;
  return (
    <svg viewBox="0 0 220 115" className="w-52 h-28 border border-slate-200 rounded-lg bg-white shrink-0">
      <rect x="42" y="24" width="136" height="66" fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" />
      <text x="110" y="106" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
        a = {formatVN(a)}
      </text>
      <text x="184" y="61" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
        b = {formatVN(b)}
      </text>
    </svg>
  );
}

interface PrintableWorksheetModalProps {
  pack: GeneratedMaterialPack;
  onClose: () => void;
}

export const PrintableWorksheetModal: React.FC<PrintableWorksheetModalProps> = ({ pack, onClose }) => {
  const [edition, setEdition] = React.useState<'student' | 'teacher'>('student');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-white print:p-0">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:border-0 print:rounded-none print:max-h-none print:max-w-none print:shadow-none">
        {/* Toolbar (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="inline-flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setEdition('student')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                edition === 'student' ? 'bg-sky-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bản in cho Học sinh
            </button>
            <button
              type="button"
              onClick={() => setEdition('teacher')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                edition === 'teacher' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bản Đáp án &amp; Gợi mở Giáo viên
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors"
            >
              <Printer className="w-4 h-4" />
              In / Lưu PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-200/70"
              aria-label="Đóng bản xem trước in"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet Content */}
        <div className="flex-1 overflow-y-auto p-8 print:p-4 print:overflow-visible bg-white">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Socratix · Toán Lớp 5 (CT GDPT 2018)
              </p>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">{pack.title}</h2>
              <p className="text-xs text-slate-600 mt-1">
                Mạch kiến thức: {pack.strand} · {edition === 'student' ? 'Phiếu bài làm học sinh' : 'Bản đáp án & kịch bản gợi mở dành cho Giáo viên'}
              </p>
            </div>
            {edition === 'student' && (
              <div className="text-xs text-slate-700 space-y-1.5 min-w-[210px] border border-slate-300 rounded-lg p-3">
                <div>Họ và tên: ........................................</div>
                <div>Lớp: 5...... · Ngày: ...../...../202...</div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {pack.questions.map((q, idx) => (
              <div key={q.id || idx} className="break-inside-avoid pb-5 border-b border-slate-200 last:border-b-0">
                <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-900 mb-1">
                      Bài {idx + 1}:
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed">{q.prompt}</p>
                  </div>
                  <MiniQuestionDiagram q={q} />
                </div>

                {edition === 'student' ? (
                  <div className="mt-4 space-y-5">
                    <p className="text-xs font-semibold text-slate-500">Bài giải:</p>
                    <div className="border-b border-dotted border-slate-400 h-5" />
                    <div className="border-b border-dotted border-slate-400 h-5" />
                    <div className="border-b border-dotted border-slate-400 h-5" />
                    <div className="border-b border-dotted border-slate-400 h-5" />
                  </div>
                ) : (
                  <div className="mt-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-bold text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Đáp số chuẩn: <span className="font-mono">{q.expectedAnswer}</span>
                      </span>
                      <span>·</span>
                      <span>Công thức: <strong className="font-mono">{q.formulaUsed}</strong></span>
                    </div>
                    <p><strong>Gợi mở Socratic 1:</strong> {q.socraticStep1}</p>
                    <p><strong>Gợi mở Socratic 2:</strong> {q.socraticStep2}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
