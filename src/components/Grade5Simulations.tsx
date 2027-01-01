import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Box,
  PieChart,
  Dices,
  AlertTriangle,
  CheckCircle2,
  MessageCircleQuestion,
} from 'lucide-react';
import { formatVN, round2 } from '../utils/geometryMath';

interface SimulationProps {
  onAskTutor: (problemText: string, topicId: string) => void;
}

/**
 * Side-view car SVG facing RIGHT by default (windshield & bright headlight on right).
 * Flipping with -scale-x-100 makes Xe B face LEFT toward Xe A in opposite-direction motion!
 */
const SideViewCar: React.FC<{
  direction: 'right' | 'left';
  bodyColor: string;
  roofColor: string;
  label: string;
}> = ({ direction, bodyColor, roofColor, label }) => (
  <svg
    viewBox="0 0 72 34"
    className={`w-14 h-7 drop-shadow-sm transition-transform duration-200 ${
      direction === 'left' ? '-scale-x-100' : ''
    }`}
    role="img"
    aria-label={label}
  >
    {/* Subtle headlight beam pointing right (front of car) */}
    <polygon points="62,19 72,15 72,24" fill="#FDE047" opacity="0.55" />
    {/* Lower Car Chassis */}
    <path
      d="M 6 24 L 6 17 C 6 15 8 14 11 14 L 18 14 L 25 6 C 27 4 30 4 34 4 L 44 4 C 48 4 51 6 54 12 L 60 14 C 63 15 64 17 64 20 L 64 24 C 64 25.5 62.5 26 60 26 L 10 26 C 7.5 26 6 25 6 24 Z"
      fill={bodyColor}
      stroke="#0F294A"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Roof Accent */}
    <path
      d="M 24 13 L 28 7 C 29.5 6 31.5 6 34 6 L 43 6 C 46 6 48.5 7.5 50.5 13 Z"
      fill={roofColor}
    />
    {/* Front & Rear Windows */}
    <path d="M 37 7.5 L 43 7.5 C 45.5 7.5 47.5 9 49 13 L 37 13 Z" fill="#E0F2FE" stroke="#0F294A" strokeWidth="1.4" />
    <path d="M 26.5 13 L 29.5 7.5 L 35 7.5 L 35 13 Z" fill="#BAE6FD" stroke="#0F294A" strokeWidth="1.4" />
    {/* Headlight (Front = Right) */}
    <rect x="59" y="16.5" width="4.5" height="4" rx="1.5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1" />
    {/* Taillight (Rear = Left) */}
    <rect x="6.5" y="16.5" width="3.5" height="4" rx="1" fill="#EF4444" />
    {/* Wheels */}
    <circle cx="19" cy="26" r="5.2" fill="#1E293B" stroke="#0F172A" strokeWidth="1.5" />
    <circle cx="19" cy="26" r="2.2" fill="#E2E8F0" />
    <circle cx="51" cy="26" r="5.2" fill="#1E293B" stroke="#0F172A" strokeWidth="1.5" />
    <circle cx="51" cy="26" r="2.2" fill="#E2E8F0" />
  </svg>
);

/* ============================================================================
 * 1. MÔ PHỎNG TOÁN CHUYỂN ĐỘNG ĐỀU (s = v × t) — HKII LỚP 5
 * ============================================================================ */
export const MotionSimulationLab: React.FC<SimulationProps> = ({ onAskTutor }) => {
  const [mode, setMode] = useState<'opposite' | 'same_direction' | 'single'>('opposite');
  const [distanceKm, setDistanceKm] = useState<number>(120);
  const [v1, setV1] = useState<number>(45);
  const [v2, setV2] = useState<number>(35);
  const [elapsedHours, setElapsedHours] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  const calc = useMemo(() => {
    if (mode === 'opposite') {
      const sumV = v1 + v2;
      const meetTime = round2(distanceKm / sumV);
      const meetPos = round2(v1 * meetTime);
      return {
        valid: true,
        warning: '',
        targetTime: meetTime,
        meetPos,
        formula: `t = ${distanceKm} : (${v1} + ${v2}) = ${formatVN(meetTime)} giờ`,
        summary: `Gặp nhau sau ${formatVN(meetTime)} giờ, cách A ${formatVN(meetPos)} km.`,
      };
    }
    if (mode === 'same_direction') {
      if (v1 <= v2) {
        return {
          valid: false,
          warning: 'Vận tốc xe A (v₁) phải lớn hơn xe B (v₂) mới đuổi kịp.',
          targetTime: 4,
          meetPos: distanceKm,
          formula: 'v₁ ≤ v₂ (không đuổi kịp)',
          summary: 'Hãy tăng vận tốc xe A hoặc giảm vận tốc xe B.',
        };
      }
      const diffV = v1 - v2;
      const catchTime = round2(distanceKm / diffV);
      const catchPos = round2(v1 * catchTime);
      return {
        valid: true,
        warning: '',
        targetTime: catchTime,
        meetPos: catchPos,
        formula: `t = ${distanceKm} : (${v1} - ${v2}) = ${formatVN(catchTime)} giờ`,
        summary: `Xe A đuổi kịp sau ${formatVN(catchTime)} giờ (đi được ${formatVN(catchPos)} km).`,
      };
    }
    const singleTime = round2(distanceKm / v1);
    return {
      valid: true,
      warning: '',
      targetTime: singleTime,
      meetPos: distanceKm,
      formula: `t = ${distanceKm} : ${v1} = ${formatVN(singleTime)} giờ`,
      summary: `Đi hết ${distanceKm} km trong ${formatVN(singleTime)} giờ.`,
    };
  }, [mode, distanceKm, v1, v2]);

  useEffect(() => {
    setElapsedHours(0);
    setPlaying(false);
  }, [mode, distanceKm, v1, v2]);

  useEffect(() => {
    if (!playing || !calc.valid) return;
    lastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dtSec = (now - lastTsRef.current) / 1000;
      lastTsRef.current = now;
      setElapsedHours((prev) => {
        const speedScale = Math.max(0.4, calc.targetTime / 4);
        const next = prev + dtSec * speedScale;
        if (next >= calc.targetTime) {
          setPlaying(false);
          return calc.targetTime;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, calc.valid, calc.targetTime]);

  const maxTrackKm = mode === 'same_direction' && calc.valid ? Math.max(distanceKm, calc.meetPos) : distanceKm;
  const posA = Math.min(maxTrackKm, round2(v1 * elapsedHours));
  const posB =
    mode === 'opposite'
      ? Math.max(0, round2(distanceKm - v2 * elapsedHours))
      : mode === 'same_direction'
        ? Math.min(maxTrackKm, round2(distanceKm + v2 * elapsedHours))
        : distanceKm;

  const pctA = maxTrackKm > 0 ? (posA / maxTrackKm) * 100 : 0;
  const pctB = maxTrackKm > 0 ? (posB / maxTrackKm) * 100 : 100;
  const totalMinutes = Math.round(elapsedHours * 60);
  const clockH = Math.floor(totalMinutes / 60);
  const clockM = totalMinutes % 60;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 8 cols: Animated Motion Stage */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            {(
              [
                { id: 'opposite', label: 'Ngược chiều' },
                { id: 'same_direction', label: 'Cùng chiều' },
                { id: 'single', label: '1 xe cơ bản' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === m.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="font-mono text-base font-bold tabular-nums text-sky-800 bg-sky-50 border border-sky-200 rounded-xl px-4 py-2">
            {clockH} giờ {String(clockM).padStart(2, '0')} phút
          </div>
        </div>

        {/* Visual Road Stage */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700 mb-4">
            <span>A (0 km)</span>
            <span className="font-mono tabular-nums text-slate-900">
              AB = {distanceKm} km
            </span>
            <span>{mode === 'same_direction' ? `${formatVN(maxTrackKm)} km` : `B (${distanceKm} km)`}</span>
          </div>

          {/* Road Track with 2 clear lanes & head-to-head cars for opposite direction */}
          <div className="relative h-44 bg-white border border-slate-200 rounded-xl px-9 flex items-center">
            <div className="relative w-full h-14 bg-slate-700 rounded-2xl shadow-inner flex items-center">
              {/* Dashed road centerline */}
              <div className="w-full border-t-2 border-dashed border-white/55" />

              {/* Distance traveled bar for Car A */}
              <div
                className="absolute left-0 top-0 h-1.5 bg-sky-400 rounded-tl-2xl"
                style={{ width: `${Math.min(100, pctA)}%` }}
              />
              {/* Distance traveled bar for Car B (from right when opposite) */}
              {mode === 'opposite' && (
                <div
                  className="absolute right-0 bottom-0 h-1.5 bg-emerald-400 rounded-br-2xl"
                  style={{ width: `${Math.min(100, 100 - pctB)}%` }}
                />
              )}

              {mode === 'same_direction' && maxTrackKm > 0 && (
                <div
                  className="absolute -top-7 -translate-x-1/2 text-xs font-mono font-semibold text-slate-500"
                  style={{ left: `${(distanceKm / maxTrackKm) * 100}%` }}
                >
                  B ({distanceKm} km)
                </div>
              )}

              {/* Vehicle A (always drives LEFT → RIGHT, facing RIGHT) */}
              <div
                className="absolute -top-11 -translate-x-1/2 flex flex-col items-center transition-transform duration-75 z-10"
                style={{ left: `${Math.min(100, pctA)}%` }}
              >
                <span className="text-xs font-bold text-sky-900 whitespace-nowrap bg-sky-50 border border-sky-200 rounded-md px-2 py-0.5 mb-1 font-mono tabular-nums shadow-xs">
                  Xe A → · {formatVN(posA)} km
                </span>
                <SideViewCar
                  direction="right"
                  bodyColor="#1E6FD9"
                  roofColor="#60A5FA"
                  label="Xe ô tô A đang đi sang phải"
                />
              </div>

              {/* Vehicle B (faces LEFT toward Xe A in opposite mode; faces RIGHT in same-direction mode) */}
              {mode !== 'single' && (
                <div
                  className="absolute top-6 -translate-x-1/2 flex flex-col items-center transition-transform duration-75 z-10"
                  style={{ left: `${Math.min(100, pctB)}%` }}
                >
                  <SideViewCar
                    direction={mode === 'opposite' ? 'left' : 'right'}
                    bodyColor="#059669"
                    roofColor="#34D399"
                    label={
                      mode === 'opposite'
                        ? 'Xe ô tô B đang quay đầu đi ngược chiều sang trái'
                        : 'Xe ô tô B đang đi cùng chiều sang phải'
                    }
                  />
                  <span className="text-xs font-bold text-emerald-900 whitespace-nowrap bg-emerald-50 border border-emerald-200 rounded-md px-2 py-0.5 mt-1 font-mono tabular-nums shadow-xs">
                    {mode === 'opposite' ? '← Xe B' : 'Xe B →'} · {formatVN(posB)} km
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!calc.valid}
                onClick={() => {
                  if (elapsedHours >= calc.targetTime) setElapsedHours(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-xl transition-colors"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {playing ? 'Tạm dừng' : 'Chạy mô phỏng'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setElapsedHours(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Đặt lại
              </button>
            </div>

            <div className="flex items-center gap-3 text-sm font-medium text-slate-700 flex-1 max-w-xs">
              <span className="whitespace-nowrap">Tua:</span>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, calc.targetTime)}
                step={0.05}
                value={elapsedHours}
                onChange={(e) => {
                  setPlaying(false);
                  setElapsedHours(Number(e.target.value));
                }}
                className="w-full accent-sky-700"
              />
            </div>
          </div>
        </div>

        {/* Formula Readout */}
        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-bold">
            {calc.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-emerald-800 font-mono text-base tabular-nums">{calc.formula}</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-amber-800">{calc.warning}</span>
              </>
            )}
          </div>
          <p className="text-[15px] text-slate-700">{calc.summary}</p>
        </div>
      </div>

      {/* Right 4 cols: Parameter Sliders */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <h3 className="text-lg font-bold text-slate-900">Thông số bài toán</h3>

        <div className="space-y-5">
          <div>
            <div className="flex justify-between text-sm font-semibold mb-2">
              <label htmlFor="s-slider">Quãng đường AB</label>
              <span className="font-mono tabular-nums text-sky-700">{distanceKm} km</span>
            </div>
            <input
              id="s-slider"
              type="range"
              min={20}
              max={240}
              step={10}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="w-full accent-sky-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-semibold mb-2">
              <label htmlFor="v1-slider">Vận tốc xe A (v₁)</label>
              <span className="font-mono tabular-nums text-sky-700">{v1} km/giờ</span>
            </div>
            <input
              id="v1-slider"
              type="range"
              min={10}
              max={80}
              step={5}
              value={v1}
              onChange={(e) => setV1(Number(e.target.value))}
              className="w-full accent-sky-700"
            />
          </div>

          {mode !== 'single' && (
            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <label htmlFor="v2-slider">Vận tốc xe B (v₂)</label>
                <span className="font-mono tabular-nums text-emerald-700">{v2} km/giờ</span>
              </div>
              <input
                id="v2-slider"
                type="range"
                min={10}
                max={80}
                step={5}
                value={v2}
                onChange={(e) => setV2(Number(e.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            onAskTutor(
              mode === 'opposite'
                ? `Quãng đường AB dài ${distanceKm} km. Cùng một lúc, xe A đi từ A với vận tốc ${v1} km/giờ và xe B đi ngược chiều từ B với vận tốc ${v2} km/giờ. Hỏi sau bao lâu hai xe gặp nhau?`
                : mode === 'same_direction'
                  ? `Hai điểm A và B cách nhau ${distanceKm} km. Cùng lúc, xe A đuổi theo xe B cùng chiều với vận tốc lần lượt là ${v1} km/giờ và ${v2} km/giờ. Hỏi sau bao lâu xe A đuổi kịp xe B?`
                  : `Một ô tô đi quãng đường dài ${distanceKm} km với vận tốc ${v1} km/giờ. Tính thời gian ô tô đi hết quãng đường đó.`,
              'g5-hh-05'
            )
          }
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors"
        >
          <MessageCircleQuestion className="w-4 h-4" />
          Luyện bài này cùng Gia sư AI
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. KHAI TRIỂN HÌNH HỘP CHỮ NHẬT & HÌNH LẬP PHƯƠNG (DIỆN TÍCH & THỂ TÍCH)
 * ============================================================================ */
export const SolidBoxNetLab: React.FC<SimulationProps> = ({ onAskTutor }) => {
  const [boxType, setBoxType] = useState<'cuboid' | 'cube'>('cuboid');
  const [lenA, setLenA] = useState<number>(5);
  const [widB, setWidB] = useState<number>(3);
  const [heiC, setHeiC] = useState<number>(4);
  const [hasTopLid, setHasTopLid] = useState<boolean>(true);
  const [unfoldPct, setUnfoldPct] = useState<number>(0);

  const a = lenA;
  const b = boxType === 'cube' ? lenA : widB;
  const c = boxType === 'cube' ? lenA : heiC;

  const sXq = round2((a + b) * 2 * c);
  const sDay = round2(a * b);
  const sTp = round2(sXq + (hasTopLid ? 2 * sDay : sDay));
  const volDm3 = round2(a * b * c);

  const scale = 22;
  const iso = (x: number, y: number, z: number) => ({
    px: 230 + (x - y) * scale * 0.86,
    py: 215 + (x + y) * scale * 0.48 - z * scale,
  });

  const p000 = iso(0, 0, 0);
  const pA00 = iso(a, 0, 0);
  const pAB0 = iso(a, b, 0);
  const p0B0 = iso(0, b, 0);
  const p00C = iso(0, 0, c);
  const pA0C = iso(a, 0, c);
  const pABC = iso(a, b, c);
  const p0BC = iso(0, b, c);

  const netUnit = Math.min(26, 380 / (2 * a + 2 * b + 1), 220 / (c + 2 * b + 1));
  const netX0 = 40;
  const netY0 = 25 + b * netUnit;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setBoxType('cuboid')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
                boxType === 'cuboid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Hình hộp chữ nhật
            </button>
            <button
              type="button"
              onClick={() => setBoxType('cube')}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
                boxType === 'cube' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Hình lập phương
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHasTopLid((v) => !v)}
            className={`px-4 py-2 text-sm font-semibold rounded-xl border transition-colors ${
              hasTopLid
                ? 'bg-sky-50 text-sky-800 border-sky-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {hasTopLid ? 'Hộp kín (có nắp)' : 'Bể không nắp'}
          </button>
        </div>

        {/* 3D Block & 2D Unfolded Net */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`border rounded-xl p-4 bg-slate-50/70 transition-opacity ${unfoldPct > 65 ? 'opacity-65' : 'border-sky-300'}`}>
            <div className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
              <Box className="w-4 h-4 text-sky-700" />
              Khối 3D ({volDm3} khối 1 dm³)
            </div>
            <svg viewBox="0 0 460 280" className="w-full h-56">
              {hasTopLid ? (
                <polygon
                  points={`${p00C.px},${p00C.py} ${pA0C.px},${pA0C.py} ${pABC.px},${pABC.py} ${p0BC.px},${p0BC.py}`}
                  fill="#bbf7d0"
                  stroke="#047857"
                  strokeWidth="2"
                />
              ) : (
                <polygon
                  points={`${p00C.px},${p00C.py} ${pA0C.px},${pA0C.py} ${pABC.px},${pABC.py} ${p0BC.px},${p0BC.py}`}
                  fill="rgba(226,232,240,0.4)"
                  stroke="#64748b"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}
              <polygon
                points={`${p000.px},${p000.py} ${p0B0.px},${p0B0.py} ${p0BC.px},${p0BC.py} ${p00C.px},${p00C.py}`}
                fill="#bae6fd"
                stroke="#0369a1"
                strokeWidth="2"
              />
              <polygon
                points={`${p0B0.px},${p0B0.py} ${pAB0.px},${pAB0.py} ${pABC.px},${pABC.py} ${p0BC.px},${p0BC.py}`}
                fill="#7dd3fc"
                stroke="#0369a1"
                strokeWidth="2"
              />
              {Array.from({ length: a - 1 }, (_, i) => {
                const f1 = iso(i + 1, b, 0);
                const f2 = iso(i + 1, b, c);
                return <line key={`gx-${i}`} x1={f1.px} y1={f1.py} x2={f2.px} y2={f2.py} stroke="#0369a1" strokeOpacity="0.35" strokeWidth="1" />;
              })}
              {Array.from({ length: c - 1 }, (_, i) => {
                const f1 = iso(0, b, i + 1);
                const f2 = iso(a, b, i + 1);
                return <line key={`gz-${i}`} x1={f1.px} y1={f1.py} x2={f2.px} y2={f2.py} stroke="#0369a1" strokeOpacity="0.35" strokeWidth="1" />;
              })}
              <text x={(p0B0.px + pAB0.px) / 2 + 6} y={(p0B0.py + pAB0.py) / 2 + 20} fontSize="14" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
                a = {a} dm
              </text>
              <text x={(p000.px + p0B0.px) / 2 - 54} y={(p000.py + p0B0.py) / 2 + 20} fontSize="14" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#0f172a">
                b = {b} dm
              </text>
              <text x={pAB0.px + 10} y={(pAB0.py + pABC.py) / 2} fontSize="14" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#b45309">
                c = {c} dm
              </text>
            </svg>
          </div>

          <div className={`border rounded-xl p-4 bg-slate-50/70 transition-opacity ${unfoldPct < 35 ? 'opacity-80' : 'border-emerald-300'}`}>
            <div className="text-sm font-bold text-slate-800 mb-2">
              Hình khai triển phẳng
            </div>
            <svg viewBox="0 0 460 280" className="w-full h-56">
              <rect x={netX0} y={netY0} width={a * netUnit} height={c * netUnit} fill="#bae6fd" stroke="#0369a1" strokeWidth="1.8" />
              <rect x={netX0 + a * netUnit} y={netY0} width={b * netUnit} height={c * netUnit} fill="#7dd3fc" stroke="#0369a1" strokeWidth="1.8" />
              <rect x={netX0 + (a + b) * netUnit} y={netY0} width={a * netUnit} height={c * netUnit} fill="#bae6fd" stroke="#0369a1" strokeWidth="1.8" />
              <rect x={netX0 + (2 * a + b) * netUnit} y={netY0} width={b * netUnit} height={c * netUnit} fill="#7dd3fc" stroke="#0369a1" strokeWidth="1.8" />

              <rect x={netX0} y={netY0 + c * netUnit} width={a * netUnit} height={b * netUnit} fill="#bbf7d0" stroke="#047857" strokeWidth="1.8" />
              {hasTopLid && (
                <rect x={netX0} y={netY0 - b * netUnit} width={a * netUnit} height={b * netUnit} fill="#bbf7d0" stroke="#047857" strokeWidth="1.8" />
              )}

              <text x={netX0 + (a * netUnit) / 2} y={netY0 + (c * netUnit) / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0c4a6e">
                Mặt 1
              </text>
              <text x={netX0 + (a + b / 2) * netUnit} y={netY0 + (c * netUnit) / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0c4a6e">
                Mặt 2
              </text>
              <text x={netX0 + (a * netUnit) / 2} y={netY0 + (c + b / 2) * netUnit + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#065f46">
                Đáy dưới
              </text>
              {hasTopLid && (
                <text x={netX0 + (a * netUnit) / 2} y={netY0 - (b * netUnit) / 2 + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#065f46">
                  Nắp trên
                </text>
              )}
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
          <span>Khối 3D</span>
          <input
            type="range"
            min={0}
            max={100}
            value={unfoldPct}
            onChange={(e) => setUnfoldPct(Number(e.target.value))}
            className="flex-1 accent-emerald-700"
          />
          <span>Khai triển phẳng</span>
        </div>
      </div>

      {/* Right 4 cols: Sliders & Live Volume/Surface Area */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm font-semibold mb-1.5">
              <label htmlFor="box-a">{boxType === 'cube' ? 'Cạnh (a)' : 'Chiều dài (a)'}</label>
              <span className="font-mono tabular-nums text-sky-700">{a} dm</span>
            </div>
            <input id="box-a" type="range" min={1} max={7} value={lenA} onChange={(e) => setLenA(Number(e.target.value))} className="w-full accent-sky-700" />
          </div>

          {boxType === 'cuboid' && (
            <>
              <div>
                <div className="flex justify-between text-sm font-semibold mb-1.5">
                  <label htmlFor="box-b">Chiều rộng (b)</label>
                  <span className="font-mono tabular-nums text-sky-700">{b} dm</span>
                </div>
                <input id="box-b" type="range" min={1} max={6} value={widB} onChange={(e) => setWidB(Number(e.target.value))} className="w-full accent-sky-700" />
              </div>
              <div>
                <div className="flex justify-between text-sm font-semibold mb-1.5">
                  <label htmlFor="box-c">Chiều cao (c)</label>
                  <span className="font-mono tabular-nums text-amber-700">{c} dm</span>
                </div>
                <input id="box-c" type="range" min={1} max={6} value={heiC} onChange={(e) => setHeiC(Number(e.target.value))} className="w-full accent-amber-700" />
              </div>
            </>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            <div className="text-sm text-slate-600">Diện tích xung quanh</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">{sXq} dm²</div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3.5">
            <div className="text-sm text-emerald-800">
              Diện tích toàn phần ({hasTopLid ? '2 đáy' : '1 đáy'})
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-900 mt-0.5">{sTp} dm²</div>
          </div>
          <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-3.5">
            <div className="text-sm text-sky-800">Thể tích (V = a × b × c)</div>
            <div className="text-xl font-bold font-mono tabular-nums text-sky-900 mt-0.5">
              {volDm3} dm³ <span className="text-sm font-semibold">(= {volDm3} lít)</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskTutor(
              `Một ${hasTopLid ? 'hộp' : 'bể cá không nắp'} dạng ${boxType === 'cube' ? `hình lập phương cạnh ${a} dm` : `hình hộp chữ nhật dài ${a} dm, rộng ${b} dm, cao ${c} dm`}. Tính diện tích toàn phần và thể tích (theo đơn vị lít).`,
              'g5-hh-04'
            )
          }
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors"
        >
          <MessageCircleQuestion className="w-4 h-4" />
          Hỏi Gia sư AI về hình khối này
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. BIỂU ĐỒ HÌNH QUẠT TRÒN & VÒNG QUAY XÁC SUẤT (THỐNG KÊ & XÁC SUẤT LỚP 5)
 * ============================================================================ */
export const StatsProbabilityLab: React.FC<SimulationProps> = ({ onAskTutor }) => {
  const [totalStudents, setTotalStudents] = useState<number>(40);
  const [soccerPct, setSoccerPct] = useState<number>(35);
  const [swimPct, setSwimPct] = useState<number>(25);
  const [badmintonPct, setBadmintonPct] = useState<number>(20);

  const chessPct = Math.max(0, 100 - soccerPct - swimPct - badmintonPct);

  const [spins, setSpins] = useState<{ blue: number; amber: number; green: number; red: number }>({
    blue: 0,
    amber: 0,
    green: 0,
    red: 0,
  });
  const [lastColor, setLastColor] = useState<string>('');

  const totalSpins = spins.blue + spins.amber + spins.green + spins.red;

  const runSpins = (times: number) => {
    const next = { ...spins };
    let latest = lastColor;
    for (let i = 0; i < times; i++) {
      const r = Math.random();
      if (r < 0.35) {
        next.blue += 1;
        latest = 'Xanh lam';
      } else if (r < 0.65) {
        next.amber += 1;
        latest = 'Vàng';
      } else if (r < 0.85) {
        next.green += 1;
        latest = 'Xanh lá';
      } else {
        next.red += 1;
        latest = 'Đỏ';
      }
    }
    setSpins(next);
    setLastColor(latest);
  };

  const segments = [
    { name: 'Bóng đá', pct: soccerPct, color: '#0284c7' },
    { name: 'Bơi lội', pct: swimPct, color: '#059669' },
    { name: 'Cầu lông', pct: badmintonPct, color: '#d97706' },
    { name: 'Cờ vua', pct: chessPct, color: '#6366f1' },
  ];

  let accDeg = 0;
  const piePaths = segments.map((seg) => {
    const startAngle = (accDeg - 90) * (Math.PI / 180);
    const sweepDeg = (seg.pct / 100) * 360;
    accDeg += sweepDeg;
    const endAngle = (accDeg - 90) * (Math.PI / 180);
    const largeArc = sweepDeg > 180 ? 1 : 0;
    const r = 82;
    const cx = 100;
    const cy = 100;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const d =
      seg.pct >= 100
        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
        : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    return { ...seg, d };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 6 cols: Interactive Pie Chart */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-sky-700" />
            Biểu đồ hình quạt tròn (100%)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
          <svg viewBox="0 0 200 200" className="w-48 h-48 mx-auto">
            {piePaths.map((slice, idx) =>
              slice.pct > 0 ? (
                <path key={idx} d={slice.d} fill={slice.color} stroke="#ffffff" strokeWidth="2" />
              ) : null
            )}
          </svg>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between font-bold text-slate-900 pb-2 border-b border-slate-100">
              <span>Tổng sĩ số</span>
              <span className="font-mono tabular-nums text-sky-700">{totalStudents} HS</span>
            </div>
            {segments.map((seg) => (
              <div key={seg.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="w-3 h-3 rounded-xs shrink-0" style={{ backgroundColor: seg.color }} />
                  {seg.name}
                </span>
                <span className="font-mono tabular-nums font-bold text-slate-900">
                  {seg.pct}% ({formatVN((totalStudents * seg.pct) / 100)})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3.5 pt-3 border-t border-slate-100">
          <div>
            <div className="flex justify-between text-sm font-semibold mb-1">
              <span>Sĩ số lớp</span>
              <span className="font-mono tabular-nums">{totalStudents} HS</span>
            </div>
            <input type="range" min={20} max={60} step={4} value={totalStudents} onChange={(e) => setTotalStudents(Number(e.target.value))} className="w-full accent-slate-900" />
          </div>
          <div>
            <div className="flex justify-between text-sm font-semibold mb-1">
              <span>Bóng đá</span>
              <span className="font-mono tabular-nums text-sky-700">{soccerPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={Math.max(5, 95 - swimPct - badmintonPct)}
              step={5}
              value={soccerPct}
              onChange={(e) => setSoccerPct(Number(e.target.value))}
              className="w-full accent-sky-700"
            />
          </div>
          <div>
            <div className="flex justify-between text-sm font-semibold mb-1">
              <span>Bơi lội</span>
              <span className="font-mono tabular-nums text-emerald-700">{swimPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={Math.max(5, 95 - soccerPct - badmintonPct)}
              step={5}
              value={swimPct}
              onChange={(e) => setSwimPct(Number(e.target.value))}
              className="w-full accent-emerald-700"
            />
          </div>
          <div>
            <div className="flex justify-between text-sm font-semibold mb-1">
              <span>Cầu lông</span>
              <span className="font-mono tabular-nums text-amber-700">{badmintonPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={Math.max(5, 95 - soccerPct - swimPct)}
              step={5}
              value={badmintonPct}
              onChange={(e) => setBadmintonPct(Number(e.target.value))}
              className="w-full accent-amber-700"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskTutor(
              `Biểu đồ hình quạt tròn thống kê ${totalStudents} học sinh Lớp 5: ${soccerPct}% thích Bóng đá, ${swimPct}% thích Bơi lội, ${badmintonPct}% thích Cầu lông, còn lại thích Cờ vua. Tính số học sinh thích Cờ vua.`,
              'g5-tk-01'
            )
          }
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-xl transition-colors"
        >
          <MessageCircleQuestion className="w-4 h-4" />
          Luyện đọc biểu đồ cùng Gia sư AI
        </button>
      </div>

      {/* Right 6 cols: Experimental Probability Spinner */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Dices className="w-5 h-5 text-amber-700" />
            Vòng quay Xác suất
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => runSpins(1)}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors"
          >
            Quay 1 lần
          </button>
          <button
            type="button"
            onClick={() => runSpins(10)}
            className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Quay 10 lần
          </button>
          <button
            type="button"
            onClick={() => runSpins(20)}
            className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Quay 20 lần
          </button>
          <button
            type="button"
            onClick={() => {
              setSpins({ blue: 0, amber: 0, green: 0, red: 0 });
              setLastColor('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <RotateCcw className="w-4 h-4" />
            Xóa
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3.5 text-sm flex items-center justify-between">
          <span className="text-slate-600">
            Tổng lượt: <strong className="font-mono tabular-nums text-slate-900">{totalSpins}</strong>
          </span>
          <span className="text-slate-600">
            Vừa quay: <strong className="text-sky-800">{lastColor || 'Chưa quay'}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2.5 font-semibold">Màu ô</th>
                <th className="py-2.5 font-semibold text-right">Số lần</th>
                <th className="py-2.5 font-semibold text-right">Tỉ số</th>
                <th className="py-2.5 font-semibold text-right">Tỉ lệ %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {[
                { label: 'Xanh lam', count: spins.blue, color: '#0284c7' },
                { label: 'Vàng', count: spins.amber, color: '#d97706' },
                { label: 'Xanh lá', count: spins.green, color: '#059669' },
                { label: 'Đỏ', count: spins.red, color: '#dc2626' },
              ].map((row) => (
                <tr key={row.label}>
                  <td className="py-3 font-sans font-semibold text-slate-800 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-xs" style={{ backgroundColor: row.color }} />
                    {row.label}
                  </td>
                  <td className="py-3 text-right text-slate-900 font-bold">{row.count}</td>
                  <td className="py-3 text-right text-sky-800">
                    {totalSpins > 0 ? `${row.count}/${totalSpins}` : '—'}
                  </td>
                  <td className="py-3 text-right text-slate-700">
                    {totalSpins > 0 ? `${formatVN((row.count / totalSpins) * 100)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          disabled={totalSpins === 0}
          onClick={() =>
            onAskTutor(
              `Trong thí nghiệm quay vòng quay màu ${totalSpins} lần, kim chỉ vào ô Xanh lam ${spins.blue} lần, Vàng ${spins.amber} lần, Xanh lá ${spins.green} lần và Đỏ ${spins.red} lần. Hãy viết tỉ số mô tả số lần xuất hiện màu Xanh lam và đổi sang tỉ số phần trăm.`,
              'g5-tk-02'
            )
          }
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 rounded-xl transition-colors"
        >
          <MessageCircleQuestion className="w-4 h-4" />
          Hỏi Gia sư AI về bảng kết quả
        </button>
      </div>
    </div>
  );
};
