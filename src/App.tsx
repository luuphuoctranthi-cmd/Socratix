import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  LogOut,
  LogIn,
  GraduationCap,
  User as UserIcon,
  School,
  Phone,
  Mail,
  AlertCircle,
  ExternalLink,
  Loader2,
  X,
  Menu,
  LayoutGrid,
  BookOpen,
  Compass,
  MessageCircleQuestion,
  Users,
  PanelLeftOpen,
  PanelLeftClose,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType, signInWithGoogle, signOutUser } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroOverview, AppSection } from './components/HeroOverview';
import { CurriculumGraph } from './components/CurriculumGraph';
import { GeometryLab2D } from './components/GeometryLab2D';
import { SocraticTutorStudio, GeneratedMaterialPack } from './components/SocraticTutorStudio';
import { VirtualClassroom } from './components/VirtualClassroom';
import { CurriculumNode, getTopicById } from './data/grade5Curriculum';

const INITIAL_MASTERY: Record<string, number> = {
  'g5-sp-01': 91,
  'g5-sp-02': 88,
  'g5-sp-03': 84,
  'g5-sp-04': 74,
  'g5-hh-01': 80,
  'g5-hh-02': 72,
  'g5-hh-03': 68,
  'g5-hh-04': 76,
  'g5-hh-05': 69,
  'g5-tk-01': 82,
  'g5-tk-02': 79,
  'g5-th-01': 85,
};

function SocratixAppInner() {
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('g5-hh-01');
  const [tutorProblemOverride, setTutorProblemOverride] = useState<string | undefined>(undefined);
  const [labPresetId, setLabPresetId] = useState<string>('triangle_acute');
  const [pendingDrafts, setPendingDrafts] = useState<GeneratedMaterialPack[]>([]);
  const [earnedBadges, setEarnedBadges] = useState<string[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorShowNewTab, setAuthErrorShowNewTab] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser) {
        const userDocPath = `users/${currentUser.uid}`;
        try {
          const ref = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Giáo viên Khối 5').slice(0, 98),
              rolePreference: 'teacher',
              textbook: 'ket_noi',
              grade: 5,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, userDocPath);
        }
      }
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError('');
    setAuthErrorShowNewTab(false);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      console.error('Google Sign-In failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';

      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Trình duyệt đang chặn cửa sổ bật lên (pop-up) đăng nhập Google. Hãy bấm "Mở ở tab mới" bên cạnh hoặc cho phép pop-up cho trang này rồi thử lại.'
        );
        setAuthErrorShowNewTab(true);
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError(
          'Cửa sổ đăng nhập Google đã đóng trước khi hoàn tất. Nếu cửa sổ tự tắt trong khung xem trước, hãy bấm "Mở ở tab mới" để đăng nhập ổn định.'
        );
        setAuthErrorShowNewTab(true);
      } else if (code === 'auth/cancelled-popup-request') {
        setAuthError('Đang có một cửa sổ đăng nhập Google khác đang mở. Vui lòng hoàn tất hoặc bấm Đăng nhập lại.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Tên miền hiện tại (${window.location.hostname}) chưa nằm trong danh sách tên miền được cấp phép của Firebase Authentication (Authorized domains).`
        );
        setAuthErrorShowNewTab(true);
      } else if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
        setAuthError(
          'Khung xem trước hiện tại đang hạn chế cookie bên thứ ba khi đăng nhập Google. Hãy bấm "Mở ở tab mới" để đăng nhập.'
        );
        setAuthErrorShowNewTab(true);
      } else {
        setAuthError(
          `Không thể đăng nhập Google${code ? ` (${code})` : ''}. Hãy thử mở ứng dụng ở tab trình duyệt mới rồi đăng nhập lại.`
        );
        setAuthErrorShowNewTab(true);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleOpenInLab = (topic: CurriculumNode) => {
    setSelectedTopicId(topic.id);
    if (topic.geometryPresetId) {
      setLabPresetId(topic.geometryPresetId);
    }
    setActiveSection('lab2d');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInTutor = (topic: CurriculumNode) => {
    setSelectedTopicId(topic.id);
    setTutorProblemOverride(topic.sampleProblem);
    setActiveSection('tutor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: {
    id: AppSection;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }[] = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutGrid },
    { id: 'curriculum', label: 'Chương trình 5', icon: BookOpen },
    { id: 'lab2d', label: 'Phòng lab 2D', icon: Compass },
    { id: 'tutor', label: 'Gia sư AI', icon: MessageCircleQuestion },
    { id: 'classroom', label: 'Lớp học ảo', icon: Users },
  ];

  const handleSelectSection = (section: AppSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarExpanded((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-math-grid text-[#0F294A]">
      {/* Clean Top Bar matching reference: ≡ SOCRATIX on left, primary auth action on right */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-[#CFE4F7] shadow-[0_2px_14px_-6px_rgba(30,111,217,0.16)] print:hidden">
        <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label={sidebarExpanded || mobileMenuOpen ? 'Thu gọn thanh chức năng' : 'Mở rộng thanh chức năng'}
              title={sidebarExpanded ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
              className="w-11 h-11 rounded-xl flex items-center justify-center text-[#1E3A5F] hover:bg-[#EFF6FF] hover:text-[#1E6FD9] transition-colors cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <button
              type="button"
              onClick={() => handleSelectSection('overview')}
              aria-label="SOCRATIX — Trang chủ"
              className="flex items-center hover:scale-[1.02] transition-transform whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg
                viewBox="0 0 186 44"
                className="h-9 sm:h-10 w-auto select-none"
                role="img"
                aria-label="SOCRATIX"
              >
                <defs>
                  <linearGradient id="header-socratix-gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFF06B" />
                    <stop offset="55%" stopColor="#FFCA28" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <text
                  x="6"
                  y="34"
                  fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
                  fontWeight="800"
                  fontSize="34"
                  letterSpacing="0.5"
                  fill="#124482"
                  stroke="#124482"
                  strokeWidth="7"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill"
                  transform="translate(0, 2.5)"
                >
                  SOCRATIX
                </text>
                <text
                  x="6"
                  y="34"
                  fontFamily="'Baloo 2', 'Plus Jakarta Sans', sans-serif"
                  fontWeight="800"
                  fontSize="34"
                  letterSpacing="0.5"
                  fill="url(#header-socratix-gold)"
                  stroke="#1B5FB3"
                  strokeWidth="6.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill"
                >
                  SOCRATIX
                </text>
              </svg>
            </button>
          </div>

          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-[#1E6FD9] bg-[#EBF4FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đăng xuất tài khoản Google"
              >
                <span className="max-w-[130px] truncate">{user.displayName || 'Giáo viên'}</span>
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-b from-[#F59E0B] to-[#EA7B10] hover:from-[#EA8A1A] hover:to-[#D96B08] disabled:opacity-60 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                {signingIn ? 'Đang mở...' : 'Đăng nhập'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-16 z-40 flex print:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 top-16 bg-[#0F294A]/40 backdrop-blur-[1px]"
          />
          <aside className="relative w-[256px] max-w-[82vw] h-full bg-gradient-to-b from-[#2377CC] via-[#1E6FD9] to-[#1659B8] text-white shadow-2xl px-3.5 py-5 flex flex-col justify-between overflow-y-auto">
            <nav className="flex flex-col gap-2" aria-label="Điều hướng chính">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-[15px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#5BA6EE] text-white shadow-[0_6px_16px_-4px_rgba(12,52,115,0.35)] ring-1 ring-[#FDE047]/65'
                        : 'text-white/90 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Workspace Body: Left Cobalt Vertical Sidebar + Right Content & Footer */}
      <div className="flex flex-1 min-w-0">
        {/* Desktop Cobalt-Blue Left Navigation Rail / Collapsible Sidebar */}
        <aside
          aria-label="Thanh chức năng bên trái"
          className={`hidden md:flex flex-col justify-between shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-gradient-to-b from-[#2377CC] via-[#1E6FD9] to-[#1659B8] text-white shadow-[4px_0_22px_-8px_rgba(18,74,158,0.4)] z-30 py-5 print:hidden ${
            sidebarExpanded ? 'w-[232px] px-3.5' : 'w-[76px] px-2.5'
          }`}
        >
          <nav className="flex flex-col gap-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <div key={item.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={item.label}
                    className={`transition-all cursor-pointer flex items-center whitespace-nowrap ${
                      sidebarExpanded
                        ? 'w-full gap-3.5 px-3.5 py-3 rounded-2xl text-[15px] font-bold'
                        : 'w-12 h-12 mx-auto justify-center rounded-2xl'
                    } ${
                      isActive
                        ? 'bg-[#5BA6EE] text-white shadow-[0_6px_16px_-4px_rgba(12,52,115,0.35)] ring-1 ring-[#FDE047]/70'
                        : 'text-white/85 hover:text-white hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-[22px] h-[22px] shrink-0" strokeWidth={2.1} />
                    {sidebarExpanded && <span className="truncate">{item.label}</span>}
                  </button>

                  {!sidebarExpanded && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3.5 px-3 py-1.5 rounded-xl bg-[#0F294A] text-white text-sm font-bold shadow-lg whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50"
                    >
                      {item.label}
                    </span>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Expand / Collapse Sidebar Control */}
          <div className="pt-4 border-t border-white/15">
            <div className="relative group">
              <button
                type="button"
                onClick={() => setSidebarExpanded((prev) => !prev)}
                aria-label={sidebarExpanded ? 'Thu gọn thanh chức năng' : 'Mở rộng thanh chức năng'}
                className={`transition-all cursor-pointer flex items-center text-white/85 hover:text-white hover:bg-white/15 whitespace-nowrap ${
                  sidebarExpanded
                    ? 'w-full gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold'
                    : 'w-12 h-12 mx-auto justify-center rounded-2xl'
                }`}
              >
                {sidebarExpanded ? (
                  <>
                    <PanelLeftClose className="w-5 h-5 shrink-0" />
                    <span>Thu gọn</span>
                  </>
                ) : (
                  <PanelLeftOpen className="w-5 h-5 shrink-0" />
                )}
              </button>

              {!sidebarExpanded && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3.5 px-3 py-1.5 rounded-xl bg-[#0F294A] text-white text-sm font-bold shadow-lg whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50"
                >
                  Mở rộng menu
                </span>
              )}
            </div>
          </div>
        </aside>

        {/* Right Column: Auth Banner + Main Content + Footer */}
        <div className="flex-1 min-w-0 flex flex-col">
          {authError && (
            <div className="sticky top-16 z-20 bg-amber-50 border-b border-amber-200 print:hidden">
              <div className="max-w-7xl mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-950">
                <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {authErrorShowNewTab && (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở ở tab mới
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setAuthError('')}
                    className="p-1.5 text-amber-800 hover:text-amber-950"
                    aria-label="Đóng thông báo đăng nhập"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Content View */}
          <main className="flex-1 min-w-0">
        {activeSection === 'overview' && (
          <HeroOverview onNavigate={(sec) => setActiveSection(sec)} />
        )}

        {activeSection === 'curriculum' && (
          <CurriculumGraph
            selectedTopicId={selectedTopicId}
            onSelectTopic={setSelectedTopicId}
            onOpenInLab={handleOpenInLab}
            onOpenInTutor={handleOpenInTutor}
            masteryMap={INITIAL_MASTERY}
          />
        )}

        {activeSection === 'lab2d' && (
          <GeometryLab2D
            initialPresetId={labPresetId}
            onAskFullTutor={(probText, tId) => {
              setSelectedTopicId(tId);
              setTutorProblemOverride(probText);
              setActiveSection('tutor');
            }}
          />
        )}

        {activeSection === 'tutor' && (
          <SocraticTutorStudio
            initialTopicId={selectedTopicId}
            initialProblemText={tutorProblemOverride}
            user={user}
            onJumpToTopic={(tId) => {
              setSelectedTopicId(tId);
              setActiveSection('curriculum');
            }}
            onOpenGeometryFromText={() => {
              setActiveSection('lab2d');
            }}
            onSendMaterialToTeacherQueue={(pack) => {
              setPendingDrafts((prev) => [pack, ...prev]);
            }}
            onBadgeEarned={(badge) => {
              setEarnedBadges((prev) => (prev.includes(badge) ? prev : [badge, ...prev]));
            }}
          />
        )}

        {activeSection === 'classroom' && (
          <VirtualClassroom
            user={user}
            authReady={authReady}
            onSignIn={handleSignIn}
            pendingDrafts={pendingDrafts}
            onClearDraft={(idx) =>
              setPendingDrafts((prev) => prev.filter((_, i) => i !== idx))
            }
            earnedBadges={earnedBadges}
            onPracticeAssignment={(tId, probText) => {
              setSelectedTopicId(tId);
              setTutorProblemOverride(probText);
              setActiveSection('tutor');
            }}
            onOpenLabForTopic={(tId) => {
              const t = getTopicById(tId);
              setLabPresetId(t.geometryPresetId || 'triangle_acute');
              setActiveSection('lab2d');
            }}
            onOpenGeneratorForTopic={(tId) => {
              setSelectedTopicId(tId);
              setActiveSection('tutor');
            }}
          />
        )}
      </main>

          {/* Attribution & Contact Footer — Cobalt-Aqua Wave with Warm Cream-Gold Card */}
          <footer className="mt-14 bg-gradient-to-r from-[#1B67CC] via-[#228DE5] to-[#2BBEC9] py-8 px-6">
            <div className="max-w-4xl mx-auto rounded-2xl bg-[#FFFDF5] border-2 border-[#F7C95C] shadow-[0_12px_28px_-12px_rgba(12,52,115,0.35)] px-6 py-5 flex flex-col items-center text-center gap-2.5">
              <div className="inline-flex items-center gap-2 text-base font-extrabold tracking-wide text-[#1E6FD9]">
                <GraduationCap className="w-5 h-5 text-[#EA7B10] shrink-0" />
                <span>SOCRATIX - ỨNG DỤNG HỌC TOÁN TIỂU HỌC TƯƠNG TÁC</span>
              </div>

              <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-[#0F294A] leading-relaxed">
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="w-4 h-4 text-[#1E6FD9] shrink-0" />
                  <span>Ứng dụng phát triển bởi tác giả: <strong className="font-bold text-[#0F294A]">Trần Thị Lưu Phước</strong></span>
                </span>
                <span className="text-[#F59E0B] font-bold" aria-hidden="true">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <School className="w-4 h-4 text-[#0891B2] shrink-0" />
                  <span>Tổ chuyên môn 5, Trường Tiểu học Lê Văn Tám, phường Tân Mỹ, thành phố Hồ Chí Minh</span>
                </span>
              </p>

              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm text-slate-700 pt-0.5">
                <span className="font-bold text-[#0F294A]">Thông tin liên quan:</span>
                <a
                  href="tel:0972424691"
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1E6FD9] hover:text-[#1657B5] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#EA7B10] shrink-0" />
                  0972424691
                </a>
                <span className="text-slate-400" aria-hidden="true">-</span>
                <a
                  href="mailto:luuphuoctranthi@gmail.com"
                  className="inline-flex items-center gap-1.5 font-bold text-[#1E6FD9] hover:text-[#1657B5] transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#0891B2] shrink-0" />
                  luuphuoctranthi@gmail.com
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SocratixAppInner />
    </ErrorBoundary>
  );
}
