import React from 'react';
import {
  ArrowRight,
  Compass,
  MessageCircleQuestion,
  ShieldCheck,
  Users,
  GitBranch,
  FileSpreadsheet,
  Sparkles,
} from 'lucide-react';

export type AppSection = 'overview' | 'curriculum' | 'lab2d' | 'tutor' | 'classroom';

interface HeroOverviewProps {
  onNavigate: (section: AppSection) => void;
}

/**
 * Custom 3D Rounded Brand Banner matching the user's reference artwork:
 * - Arched golden SOCRATIX with thick cobalt outline & 3D drop-shadow
 * - Friendly Cú Socratix wearing graduation cap & glasses perched on the letters
 * - Vibrant cobalt-blue banner framed in sunny yellow-gold
 * - Bold rounded Baloo 2 Vietnamese headlines: white "ỨNG DỤNG HỌC TOÁN" + aqua "TIỂU HỌC TƯƠNG TÁC"
 */
const SocratixBrandLockup: React.FC = () => (
  <div className="relative select-none">
    {/* Top Arch: SOCRATIX + Cú Socratix Owl perched cleanly above the blue banner */}
    <div className="relative z-20 -mb-7 sm:-mb-9 mx-auto max-w-[600px]">
      <svg
        viewBox="0 0 700 185"
        className="w-full h-auto overflow-visible drop-shadow-[0_6px_12px_rgba(16,66,130,0.22)]"
        role="img"
        aria-label="SOCRATIX"
      >
        <defs>
          <linearGradient id="hero-socratix-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF378" />
            <stop offset="52%" stopColor="#FFD033" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <path id="socratix-arch-path" d="M 48,162 Q 350,126 652,162" fill="none" />
        </defs>

        {/* Subtle decorative floating math motifs matching poster */}
        <rect x="34" y="34" width="32" height="10" rx="5" fill="#60A5FA" stroke="#1E5EA8" strokeWidth="2.5" transform="rotate(-14 50 39)" />
        <g transform="translate(626, 26) rotate(12)">
          <rect x="10" y="0" width="9" height="28" rx="4.5" fill="#FDBA74" stroke="#B45309" strokeWidth="2.2" />
          <rect x="0" y="9.5" width="28" height="9" rx="4.5" fill="#FDBA74" stroke="#B45309" strokeWidth="2.2" />
        </g>
        {/* 4-point sunny sparkles */}
        <path d="M 38 102 L 42 114 L 54 118 L 42 122 L 38 134 L 34 122 L 22 118 L 34 114 Z" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.5" />
        <path d="M 604 54 L 607 63 L 616 66 L 607 69 L 604 78 L 601 69 L 592 66 L 601 63 Z" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.5" />

        {/* Layer 1: Deep 3D Extruded Cobalt Shadow */}
        <text
          fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="112"
          letterSpacing="3"
          fill="#11407D"
          stroke="#11407D"
          strokeWidth="26"
          strokeLinejoin="round"
          strokeLinecap="round"
          paintOrder="stroke fill"
          transform="translate(0, 7)"
        >
          <textPath href="#socratix-arch-path" startOffset="50%" textAnchor="middle">
            SOCRATIX
          </textPath>
        </text>

        {/* Layer 2: Crisp Cobalt Border + Golden Gradient Fill */}
        <text
          fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="112"
          letterSpacing="3"
          fill="url(#hero-socratix-gold)"
          stroke="#1A5EB2"
          strokeWidth="22"
          strokeLinejoin="round"
          strokeLinecap="round"
          paintOrder="stroke fill"
        >
          <textPath href="#socratix-arch-path" startOffset="50%" textAnchor="middle">
            SOCRATIX
          </textPath>
        </text>

        {/* Perched Cú Socratix Owl wearing graduation cap & glasses on top of I/X */}
        <g transform="translate(476, 2)">
          {/* Waving Left Wing */}
          <path
            d="M 28 60 C 12 52, 8 36, 18 32 C 25 29, 32 42, 36 52 Z"
            fill="#9C6644"
            stroke="#3B2314"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Right Wing */}
          <path
            d="M 86 58 C 98 64, 98 78, 86 80 Z"
            fill="#8B5A3C"
            stroke="#3B2314"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Owl Body */}
          <ellipse cx="58" cy="64" rx="28" ry="27" fill="#A6714D" stroke="#3B2314" strokeWidth="3" />
          {/* Warm Cream Belly */}
          <ellipse cx="58" cy="70" rx="18" ry="18" fill="#FDECC8" />
          {/* Belly Feather Marks */}
          <path d="M 49 66 Q 52 70 55 66 M 61 66 Q 64 70 67 66 M 55 75 Q 58 79 61 75" stroke="#B07D58" strokeWidth="2" fill="none" strokeLinecap="round" />
          {/* Owl Ears / Head Tufts */}
          <path d="M 35 42 L 32 29 L 44 37 Z" fill="#8B5A3C" stroke="#3B2314" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M 81 42 L 84 29 L 72 37 Z" fill="#8B5A3C" stroke="#3B2314" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Facial Discs */}
          <circle cx="47" cy="48" r="11" fill="#FFF7E6" stroke="#3B2314" strokeWidth="2.4" />
          <circle cx="69" cy="48" r="11" fill="#FFF7E6" stroke="#3B2314" strokeWidth="2.4" />
          {/* Glasses Bridge */}
          <line x1="57" y1="48" x2="59" y2="48" stroke="#1E3A5F" strokeWidth="2.8" />
          {/* Glasses Frames */}
          <circle cx="47" cy="48" r="11" fill="none" stroke="#1E3A5F" strokeWidth="2.8" />
          <circle cx="69" cy="48" r="11" fill="none" stroke="#1E3A5F" strokeWidth="2.8" />
          {/* Bright Eyes */}
          <circle cx="48" cy="48" r="5" fill="#1E293B" />
          <circle cx="68" cy="48" r="5" fill="#1E293B" />
          <circle cx="50" cy="46" r="1.9" fill="#FFFFFF" />
          <circle cx="70" cy="46" r="1.9" fill="#FFFFFF" />
          {/* Sunny Beak */}
          <polygon points="58,52 53,58 58,62 63,58" fill="#F59E0B" stroke="#3B2314" strokeWidth="2" strokeLinejoin="round" />
          {/* Graduation Cap */}
          <polygon points="58,6 24,20 58,32 92,20" fill="#334155" stroke="#0F172A" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M 38 25 L 38 35 Q 58 42 78 35 L 78 25" fill="#1E293B" stroke="#0F172A" strokeWidth="2.4" />
          {/* Golden Tassel */}
          <path d="M 84 22 L 88 38" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="88" cy="41" r="3.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.5" />
          {/* Little Orange Claws gripping SOCRATIX */}
          <path d="M 46 89 L 44 96 M 50 90 L 50 97 M 54 89 L 55 96" stroke="#EA7B10" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 62 89 L 61 96 M 66 90 L 66 97 M 70 89 L 72 96" stroke="#EA7B10" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </svg>
    </div>

    {/* Blue Rounded Banner with White + Sunny Gold Frame */}
    <div className="relative z-10 rounded-[28px] bg-gradient-to-b from-[#1F7CD6] via-[#1B6EC7] to-[#1455A8] p-1.5 shadow-[0_20px_42px_-16px_rgba(20,85,168,0.48)] border-[3.5px] border-[#FBBF24]">
      <div className="rounded-[22px] border-2 border-white/80 bg-gradient-to-b from-[#207BD4] via-[#1C6EC7] to-[#1559B0] px-5 sm:px-8 pt-10 sm:pt-12 pb-8 relative overflow-hidden">
        {/* Soft radiant glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -bottom-14 w-60 h-60 rounded-full bg-[#38BDF8]/25 blur-2xl"
        />

        {/* 3D Outlined Vietnamese Headline SVG (Exact Match to Reference Artwork) */}
        <div className="relative z-10 max-w-[620px] mx-auto">
          <h1 className="sr-only">SOCRATIX — Ứng dụng học Toán Tiểu học tương tác</h1>
          <svg
            viewBox="0 0 680 156"
            className="w-full h-auto overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="subtitle-aqua" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9DF6FF" />
                <stop offset="55%" stopColor="#5BE2FA" />
                <stop offset="100%" stopColor="#35C6ED" />
              </linearGradient>
            </defs>

            {/* Line 1: ỨNG DỤNG HỌC TOÁN (White with Dark Cobalt Outline & Shadow) */}
            <text
              x="340"
              y="62"
              textAnchor="middle"
              fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="54"
              letterSpacing="1"
              fill="#0E3B75"
              stroke="#0E3B75"
              strokeWidth="12"
              strokeLinejoin="round"
              strokeLinecap="round"
              paintOrder="stroke fill"
              transform="translate(0, 4)"
            >
              ỨNG DỤNG HỌC TOÁN
            </text>
            <text
              x="340"
              y="62"
              textAnchor="middle"
              fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="54"
              letterSpacing="1"
              fill="#FFFFFF"
              stroke="#12478C"
              strokeWidth="10"
              strokeLinejoin="round"
              strokeLinecap="round"
              paintOrder="stroke fill"
            >
              ỨNG DỤNG HỌC TOÁN
            </text>

            {/* Line 2: TIỂU HỌC TƯƠNG TÁC (Aqua Cyan with Dark Cobalt Outline & Shadow) */}
            <text
              x="340"
              y="134"
              textAnchor="middle"
              fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="56"
              letterSpacing="1"
              fill="#0E3B75"
              stroke="#0E3B75"
              strokeWidth="12"
              strokeLinejoin="round"
              strokeLinecap="round"
              paintOrder="stroke fill"
              transform="translate(0, 4)"
            >
              TIỂU HỌC TƯƠNG TÁC
            </text>
            <text
              x="340"
              y="134"
              textAnchor="middle"
              fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
              fontWeight="800"
              fontSize="56"
              letterSpacing="1"
              fill="url(#subtitle-aqua)"
              stroke="#12478C"
              strokeWidth="10"
              strokeLinejoin="round"
              strokeLinecap="round"
              paintOrder="stroke fill"
            >
              TIỂU HỌC TƯƠNG TÁC
            </text>
          </svg>
        </div>

        <p className="relative z-10 text-center text-[15px] sm:text-base text-sky-50/95 leading-relaxed mt-3 max-w-xl mx-auto">
          Học trực quan trên vở ô ly 2D, luyện giải toán từng bước cùng Gia sư AI Cú Socratix và kết nối lớp học cho giáo viên, học sinh, phụ huynh.
        </p>
      </div>
    </div>

    {/* Bottom White Ribbon Straddling Banner Base */}
    <div className="relative z-20 -mt-4 flex justify-center px-4">
      <div className="bg-white border-2 border-[#CFE4F7] shadow-sm rounded-full px-6 py-1.5 text-xs sm:text-sm font-extrabold tracking-wide text-[#0F294A]">
        DÀNH CHO HỌC SINH KHỐI 5 &amp; TIỂU HỌC · CHUẨN CT GDPT 2018
      </div>
    </div>
  </div>
);

export const HeroOverview: React.FC<HeroOverviewProps> = ({ onNavigate }) => {
  return (
    <div>
      {/* Hero Section: Signature 3D SOCRATIX Brand Banner + Visual Showcase */}
      <section className="max-w-7xl mx-auto px-5 sm:px-6 pt-6 pb-14 lg:pt-8 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left 7 cols: Exact 3D SOCRATIX Lockup & Primary Actions */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <SocratixBrandLockup />

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('lab2d')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-extrabold text-[#0F294A] bg-gradient-to-b from-[#FFE45E] to-[#F59E0B] hover:from-[#FEF08A] hover:to-[#EA8A1A] border-2 border-[#FDE047] rounded-2xl shadow-md transition-all whitespace-nowrap cursor-pointer"
              >
                Mở Phòng Lab 2D
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tutor')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-bold text-white bg-gradient-to-b from-[#1E75CF] to-[#1559B0] hover:from-[#1B6EC7] hover:to-[#114A96] rounded-2xl shadow-md transition-all whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#FDE047]" />
                Hỏi Cú Socratix
              </button>
            </div>
          </div>

          {/* Right 5 cols: Crisp Framed Visual Showcase */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="relative flex-1 min-h-[270px] rounded-[28px] overflow-hidden border-2 border-[#BCE0FB] bg-white shadow-[0_18px_38px_-16px_rgba(30,111,217,0.22)]">
              <img
                src="/src/assets/images/hero_socratix_math_lab_1798768931740.jpg"
                alt="Bàn học Toán Lớp 5 với vở ô ly, hình tam giác, hình thang, hình tròn, thước kẻ và compa"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Warm Cream-Gold Quick Metrics Strip */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-4 shadow-xs text-center">
              <div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1E6FD9]">04</div>
                <div className="text-xs sm:text-sm font-bold text-[#0F294A] mt-0.5">Mạch Lớp 5</div>
              </div>
              <div className="border-x border-[#FDE68A]">
                <div className="text-2xl font-extrabold font-mono tabular-nums text-[#EA7B10]">3 nấc</div>
                <div className="text-xs sm:text-sm font-bold text-[#0F294A] mt-0.5">Gợi mở AI</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold font-mono tabular-nums text-[#0891B2]">4 lab</div>
                <div className="text-xs sm:text-sm font-bold text-[#0F294A] mt-0.5">Trực quan</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Feature Cards on Cheerful Cobalt-Aqua Wave Band */}
      <section className="relative bg-gradient-to-br from-[#1C6FD9] via-[#218CE5] to-[#29B9C8] py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-sm font-bold tracking-wide text-[#FDE047] uppercase mb-2">
              Học Toán sáng tạo · Tương tác thông minh
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Bốn không gian học tập nổi bật
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="text-left p-6 rounded-[22px] bg-white border-2 border-white hover:border-[#FDE047] shadow-[0_14px_30px_-10px_rgba(12,52,115,0.28)] hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#FFF7E0] border border-[#FCD34D] flex items-center justify-center mb-4">
                  <MessageCircleQuestion className="w-6 h-6 text-[#D97706]" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F294A] group-hover:text-[#1E6FD9]">
                  Gia sư AI Cú Socratix
                </h3>
                <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                  Gợi mở tư duy từng bước, soi ảnh bài làm trong vở và khen ngợi tích cực.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E6FD9] mt-5">
                Luyện ngay <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('lab2d')}
              className="text-left p-6 rounded-[22px] bg-white border-2 border-white hover:border-[#FDE047] shadow-[0_14px_30px_-10px_rgba(12,52,115,0.28)] hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E8F4FD] border border-[#93C5FD] flex items-center justify-center mb-4">
                  <Compass className="w-6 h-6 text-[#1E6FD9]" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F294A] group-hover:text-[#1E6FD9]">
                  Phòng Lab 2D Trực Quan
                </h3>
                <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                  Kéo thả hình trên vở ô ly, mô phỏng chuyển động, hình hộp 3D và biểu đồ quạt.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E6FD9] mt-5">
                Khám phá Lab <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="text-left p-6 rounded-[22px] bg-white border-2 border-white hover:border-[#FDE047] shadow-[0_14px_30px_-10px_rgba(12,52,115,0.28)] hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E6FAF8] border border-[#67E8F9] flex items-center justify-center mb-4">
                  <GitBranch className="w-6 h-6 text-[#0891B2]" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F294A] group-hover:text-[#1E6FD9]">
                  Sơ đồ Chương trình 5
                </h3>
                <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                  12 chuyên đề từ dễ đến khó, bám sát tuần học chuẩn chương trình Toán Lớp 5.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E6FD9] mt-5">
                Xem cây kiến thức <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('classroom')}
              className="text-left p-6 rounded-[22px] bg-white border-2 border-white hover:border-[#FDE047] shadow-[0_14px_30px_-10px_rgba(12,52,115,0.28)] hover:-translate-y-1 transition-all group cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] border border-[#A5B4FC] flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-[#4338CA]" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F294A] group-hover:text-[#1E6FD9]">
                  Lớp Học Ảo &amp; Tạo Bài
                </h3>
                <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                  Sinh phiếu bài tập PDF tự động, giao bài qua mã lớp và xem bản đồ lỗ hổng.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1E6FD9] mt-5">
                Vào Lớp học ảo <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Pedagogical Safety & Classroom Section */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="card-socratix rounded-[28px] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border-2 border-[#CDE3F8] bg-sky-50 aspect-[16/9]">
              <img
                src="/src/assets/images/classroom_ecosystem_grade5_1798768933672.jpg"
                alt="Giáo viên hướng dẫn học sinh Lớp 5 thực hành ghép hình học trên bảng gỗ"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0891B2]">
              <ShieldCheck className="w-5 h-5" />
              An toàn sư phạm cho học sinh tiểu học
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F294A]">
              Khơi nguồn tư duy thay vì giải hộ bài tập
            </h2>
            <div className="space-y-3.5 text-[15px] text-slate-700 leading-relaxed">
              <p className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-[#EA7B10] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F294A]">Ngôn ngữ tích cực:</strong> Luôn khen nỗ lực trước, chỉ nhẹ chỗ nhầm và trao huy hiệu cho sự kiên trì.
                </span>
              </p>
              <p className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-[#1E6FD9] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F294A]">Kiểm chứng toán học tự động:</strong> Tự kiểm tra số không âm, công thức hình học và hằng số π = 3,14 trước khi hiển thị.
                </span>
              </p>
              <p className="flex items-start gap-3">
                <Users className="w-5 h-5 text-[#0891B2] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#0F294A]">Giáo viên duyệt nhanh 1 chạm:</strong> Mọi phiếu bài tập AI sinh đều qua kiểm duyệt của thầy/cô rồi mới giao tới học sinh.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
