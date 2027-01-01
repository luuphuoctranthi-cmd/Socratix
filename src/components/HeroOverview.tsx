import React from 'react';
import { ArrowRight, Compass, MessageCircleQuestion, ShieldCheck, Users, GitBranch } from 'lucide-react';

export type AppSection = 'overview' | 'curriculum' | 'lab2d' | 'tutor' | 'classroom';

interface HeroOverviewProps {
  onNavigate: (section: AppSection) => void;
}

export const HeroOverview: React.FC<HeroOverviewProps> = ({ onNavigate }) => {
  return (
    <div>
      {/* Hero Section: Airy, Visual-First 2-Column Split */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-sky-700 mb-3">
              Toán Lớp 5 · Chuẩn CT GDPT 2018
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
              Học Toán Lớp 5 trực quan cùng Gia sư AI gợi mở
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed mt-5 max-w-xl">
              Kết hợp Phòng thí nghiệm Hình học 2D tương tác, Gia sư AI dẫn dắt từng bước và Lớp học ảo cho giáo viên, học sinh và phụ huynh.
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-8">
              <button
                type="button"
                onClick={() => onNavigate('lab2d')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors whitespace-nowrap"
              >
                Mở Phòng lab Toán 5
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('classroom')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-semibold text-slate-800 bg-white border border-slate-300 hover:border-slate-400 rounded-xl transition-colors whitespace-nowrap"
              >
                Vào Lớp học ảo
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200/80 text-sm text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Kết nối tri thức</span>
              <span aria-hidden="true">·</span>
              <span>Chân trời sáng tạo</span>
              <span aria-hidden="true">·</span>
              <span>Cánh diều</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_socratix_math_lab_1798768931740.jpg"
                alt="Bàn học Toán Lớp 5 với vở ô ly, hình tam giác, hình thang, hình tròn, thước kẻ và compa"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Clean 4-Column Highlight Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mt-14 pt-10 border-t border-slate-200">
          <div>
            <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900">04</div>
            <div className="text-base font-bold text-slate-900 mt-1.5">Mạch kiến thức 5</div>
            <p className="text-sm text-slate-600 mt-1">Bám sát trọn vẹn CT GDPT 2018.</p>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900">3 nấc</div>
            <div className="text-base font-bold text-slate-900 mt-1.5">Gợi mở Socratic</div>
            <p className="text-sm text-slate-600 mt-1">Không giải hộ, khích lệ tự suy luận.</p>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900">4 lab</div>
            <div className="text-base font-bold text-slate-900 mt-1.5">Mô phỏng trực quan</div>
            <p className="text-sm text-slate-600 mt-1">Hình 2D, Chuyển động, Hình hộp, Xác suất.</p>
          </div>
          <div>
            <div className="text-3xl font-extrabold font-mono tabular-nums text-slate-900">3 vai trò</div>
            <div className="text-base font-bold text-slate-900 mt-1.5">Kết nối minh bạch</div>
            <p className="text-sm text-slate-600 mt-1">Giáo viên, Học sinh và Phụ huynh.</p>
          </div>
        </div>
      </section>

      {/* Core 4 Capabilities Navigation Grid */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-semibold text-sky-700 mb-1.5">Bốn phân hệ chính</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Đủ gọn cho học sinh, đủ sâu cho giáo viên
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="text-left p-7 rounded-2xl border border-slate-200 hover:border-sky-300 bg-slate-50/50 hover:bg-sky-50/30 transition-colors group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-mono font-semibold text-sky-700">01. Chương trình 5</span>
                <GitBranch className="w-5 h-5 text-sky-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 group-hover:text-sky-800">
                Sơ đồ cây kiến thức CT GDPT 2018
              </h3>
              <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                12 chuyên đề Lớp 5 sắp xếp từ dễ đến khó, đối chiếu tuần học theo cả 3 bộ sách giáo khoa.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 mt-4">
                Xem sơ đồ kiến thức <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('lab2d')}
              className="text-left p-7 rounded-2xl border border-slate-200 hover:border-sky-300 bg-slate-50/50 hover:bg-sky-50/30 transition-colors group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-mono font-semibold text-emerald-700">02. Phòng lab tương tác</span>
                <Compass className="w-5 h-5 text-emerald-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 group-hover:text-sky-800">
                Hình học 2D &amp; Mô phỏng Học kỳ II
              </h3>
              <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                Kéo thả hình trên vở ô ly, chuyển đề bài chữ thành hình 2D, mô phỏng chuyển động và khai triển hình hộp.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 mt-4">
                Mở phòng thí nghiệm <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="text-left p-7 rounded-2xl border border-slate-200 hover:border-sky-300 bg-slate-50/50 hover:bg-sky-50/30 transition-colors group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-mono font-semibold text-amber-700">03. Gia sư AI &amp; Học liệu</span>
                <MessageCircleQuestion className="w-5 h-5 text-amber-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 group-hover:text-sky-800">
                Gia sư Socratic, soi ảnh vở &amp; In đề PDF
              </h3>
              <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                Gợi mở từng bước thay vì đưa đáp án, đọc ảnh bài làm viết tay và tự sinh phiếu bài tập có kiểm chứng toán học.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 mt-4">
                Luyện cùng Gia sư AI <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('classroom')}
              className="text-left p-7 rounded-2xl border border-slate-200 hover:border-sky-300 bg-slate-50/50 hover:bg-sky-50/30 transition-colors group"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-mono font-semibold text-indigo-700">04. Lớp học ảo</span>
                <Users className="w-5 h-5 text-indigo-700" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 group-hover:text-sky-800">
                Giáo viên, Học sinh &amp; Phụ huynh
              </h3>
              <p className="text-[15px] text-slate-600 mt-2 leading-relaxed">
                Giao bài qua mã lớp, duyệt học liệu AI 1 chạm, xem bản đồ nhiệt lỗ hổng kiến thức và báo cáo phụ huynh.
              </p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 mt-4">
                Mở Lớp học ảo <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 5: Điểm khác biệt & An toàn sư phạm */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
              <img
                src="/src/assets/images/classroom_ecosystem_grade5_1798768933672.jpg"
                alt="Giáo viên hướng dẫn học sinh Lớp 5 thực hành ghép hình học trên bảng gỗ"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              An toàn sư phạm cho học sinh tiểu học
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Dẫn dắt tư duy thay vì giải hộ bài tập
            </h2>
            <div className="space-y-4 text-[15px] text-slate-600 leading-relaxed">
              <p>
                <strong className="text-slate-900">Ngôn ngữ tích cực:</strong> Luôn khen nỗ lực trước, chỉ nhẹ chỗ nhầm và trao huy hiệu cho sự kiên trì.
              </p>
              <p>
                <strong className="text-slate-900">Kiểm chứng toán học tự động:</strong> Tự kiểm tra số không âm, công thức hình học và hằng số π = 3,14 trước khi hiển thị.
              </p>
              <p>
                <strong className="text-slate-900">Giáo viên kiểm duyệt trước khi giao:</strong> Mọi phiếu bài tập AI sinh đều chờ thầy/cô duyệt nhanh rồi mới gửi tới học sinh.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
