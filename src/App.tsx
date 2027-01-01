import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { LogOut, LogIn, GraduationCap, User as UserIcon, School, Phone, Mail, AlertCircle, ExternalLink, Loader2, X } from 'lucide-react';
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

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'curriculum', label: 'Chương trình 5' },
    { id: 'lab2d', label: 'Phòng lab 2D' },
    { id: 'tutor', label: 'Gia sư AI' },
    { id: 'classroom', label: 'Lớp học ảo' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-[68px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className="text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Socratix
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-[15px] font-semibold">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-sky-700 border-sky-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                {signingIn ? 'Đang mở...' : 'Đăng nhập'}
              </button>
            )}
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2.5 flex items-center gap-5 overflow-x-auto text-sm font-semibold">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeSection === item.id
                  ? 'text-sky-700 border-sky-700'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {authError && (
        <div className="sticky top-[68px] z-20 bg-amber-50 border-b border-amber-200">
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
      <main className="flex-1">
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

      {/* Attribution & Contact Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-7 flex flex-col items-center text-center gap-2.5">
          <div className="inline-flex items-center gap-2 text-base font-bold tracking-wide text-slate-900">
            <GraduationCap className="w-5 h-5 text-sky-700 shrink-0" />
            <span>SOCRATIX - ỨNG DỤNG HỌC TOÁN TIỂU HỌC TƯƠNG TÁC</span>
          </div>

          <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-slate-700 leading-relaxed">
            <span className="inline-flex items-center gap-1.5">
              <UserIcon className="w-4 h-4 text-sky-700 shrink-0" />
              <span>Ứng dụng phát triển bởi tác giả: <strong className="font-semibold text-slate-900">Trần Thị Lưu Phước</strong></span>
            </span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1.5">
              <School className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Tổ chuyên môn 5, Trường Tiểu học Lê Văn Tám, phường Tân Mỹ, thành phố Hồ Chí Minh</span>
            </span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm text-slate-600 pt-0.5">
            <span className="font-semibold text-slate-800">Thông tin liên quan:</span>
            <a
              href="tel:0972424691"
              className="inline-flex items-center gap-1.5 font-mono font-medium text-sky-800 hover:text-sky-950 transition-colors"
            >
              <Phone className="w-4 h-4 text-sky-700 shrink-0" />
              0972424691
            </a>
            <span className="text-slate-400" aria-hidden="true">-</span>
            <a
              href="mailto:luuphuoctranthi@gmail.com"
              className="inline-flex items-center gap-1.5 font-medium text-sky-800 hover:text-sky-950 transition-colors"
            >
              <Mail className="w-4 h-4 text-sky-700 shrink-0" />
              luuphuoctranthi@gmail.com
            </a>
          </div>
        </div>
      </footer>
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
