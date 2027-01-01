import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Plus,
  CheckCircle2,
  Award,
  BookOpen,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  LogIn,
  Loader2,
  HeartHandshake,
  Printer,
  KeyRound,
  Send,
  X,
  Lock,
  ShieldCheck,
  Copy,
  Check,
  LogOut,
  UserPlus,
  Trash2,
  RefreshCw,
  GraduationCap,
  Share2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { THINKING_BADGES, getTopicById } from '../data/grade5Curriculum';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GeneratedMaterialPack } from './SocraticTutorStudio';
import { PrintableWorksheetModal } from './PrintableWorksheetModal';

export type ClassroomRole = 'teacher' | 'student' | 'parent';

export interface ClassroomRecord {
  id: string;
  teacherId: string;
  name: string;
  grade: number;
  joinCode: string;
  studentCount: number;
}

export interface ApprovedAssignment {
  id: string;
  classroomId: string;
  topicId: string;
  title: string;
  strand: string;
  difficulty: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  materialType: 'bai_tap' | 'de_kiem_tra' | 'vi_du';
  status: 'draft' | 'approved' | 'archived';
  questionCount: number;
  questionPrompts: string[];
  mathValidated: boolean;
}

export interface RosterStudentRecord {
  id: string;
  classroomId: string;
  teacherId: string;
  joinCode: string;
  studentName: string;
  studentCode: string;
  parentCode: string;
  boardKey: string;
  masteryByTopic: Record<string, number>;
  sessionsThisWeek: number;
  weakTopicId: string;
  recentMistake: string;
  parentTip: string;
  badges: string[];
}

interface VerifiedAccessSession {
  passKey: string;
  role: 'student' | 'parent';
  joinCode: string;
  accessCode: string;
  classroomId: string;
  classroomName: string;
  teacherId: string;
  boardKey: string;
  studentId: string;
  studentName: string;
  masteryByTopic: Record<string, number>;
  sessionsThisWeek: number;
  weakTopicId: string;
  recentMistake: string;
  parentTip: string;
  badges: string[];
}

interface VirtualClassroomProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  pendingDrafts: GeneratedMaterialPack[];
  onClearDraft: (index: number) => void;
  earnedBadges: string[];
  onPracticeAssignment: (topicId: string, problemText: string) => void;
  onOpenLabForTopic: (topicId: string) => void;
  onOpenGeneratorForTopic: (topicId: string) => void;
}

const HEATMAP_TOPICS = [
  { id: 'g5-sp-03', label: 'Thập phân', field: 'scoreDecimal' },
  { id: 'g5-sp-04', label: 'Tỉ số %', field: 'scorePercent' },
  { id: 'g5-hh-01', label: 'Tam giác', field: 'scoreTriangle' },
  { id: 'g5-hh-02', label: 'Hình thang', field: 'scoreTrapezoid' },
  { id: 'g5-hh-03', label: 'Hình tròn', field: 'scoreCircle' },
  { id: 'g5-tk-01', label: 'Biểu đồ', field: 'scoreChart' },
] as const;

const STARTER_GRADE5_ASSIGNMENTS: Array<{
  topicId: string;
  title: string;
  strand: string;
  difficulty: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  materialType: 'bai_tap' | 'de_kiem_tra' | 'vi_du';
  questionPrompts: string[];
}> = [
  {
    topicId: 'g5-hh-01',
    title: 'Phiếu luyện tập: Diện tích Hình tam giác',
    strand: 'Hình học và đo lường',
    difficulty: 'thong_hieu',
    materialType: 'bai_tap',
    questionPrompts: [
      'Một lá cờ hình tam giác có độ dài đáy 8 cm và chiều cao tương ứng 5 cm. Tính diện tích lá cờ đó.',
      'Một mảnh đất hình tam giác vuông có hai cạnh góc vuông dài 12 m và 7,5 m. Tính diện tích mảnh đất.',
      'Cho hình tam giác có diện tích 24 cm² và chiều cao 6 cm. Tính độ dài cạnh đáy tương ứng.',
    ],
  },
  {
    topicId: 'g5-hh-03',
    title: 'Ôn tập: Chu vi và Diện tích Hình tròn',
    strand: 'Hình học và đo lường',
    difficulty: 'nhan_biet',
    materialType: 'bai_tap',
    questionPrompts: [
      'Một mặt bàn hình tròn có bán kính r = 3 cm trên bản vẽ tỉ lệ. Tính chu vi và diện tích mặt bàn đó.',
      'Bánh xe đạp có đường kính 0,6 m. Hỏi bánh xe lăn 10 vòng thì đi được quãng đường bao nhiêu mét?',
    ],
  },
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function buildBoardKey(joinCode: string, classroomId: string): string {
  const cleanJoin = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'SOC5';
  const cleanId = classroomId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'CLASS5';
  return `BRD-${cleanJoin}-${cleanId}`.slice(0, 36);
}

function generateRandomCode(prefix: 'HS' | 'PH', existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let body = '';
    for (let i = 0; i < 4; i++) {
      body += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    const candidate = `${prefix}-${body}`;
    if (!existingCodes.has(candidate)) {
      existingCodes.add(candidate);
      return candidate;
    }
  }
  const fallback = `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
  existingCodes.add(fallback);
  return fallback;
}

function clampScore(value: unknown): number {
  const n = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(100, n));
}

function extractMasteryFromDoc(data: Record<string, unknown>): Record<string, number> {
  return {
    'g5-sp-03': clampScore(data.scoreDecimal),
    'g5-sp-04': clampScore(data.scorePercent),
    'g5-hh-01': clampScore(data.scoreTriangle),
    'g5-hh-02': clampScore(data.scoreTrapezoid),
    'g5-hh-03': clampScore(data.scoreCircle),
    'g5-tk-01': clampScore(data.scoreChart),
  };
}

function masteryToScoreFields(mastery: Record<string, number>) {
  return {
    scoreDecimal: clampScore(mastery['g5-sp-03']),
    scorePercent: clampScore(mastery['g5-sp-04']),
    scoreTriangle: clampScore(mastery['g5-hh-01']),
    scoreTrapezoid: clampScore(mastery['g5-hh-02']),
    scoreCircle: clampScore(mastery['g5-hh-03']),
    scoreChart: clampScore(mastery['g5-tk-01']),
  };
}

function sanitizeSafeTopicId(topicId: string): string {
  const cleaned = topicId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return cleaned.length >= 3 ? cleaned : 'g5-hh-01';
}

function sanitizeStringArray(values: string[], maxItems = 10, maxItemLen = 340): string[] {
  return values
    .slice(0, maxItems)
    .map((v) => String(v || '').trim().slice(0, maxItemLen));
}

function encodePromptSummary(prompts: string[]): string {
  const joined = prompts
    .slice(0, 4)
    .map((p) => p.replace(/\|\|/g, ' ').trim())
    .filter(Boolean)
    .join(' || ');
  return (joined || 'Hoàn thành bài tập theo hướng dẫn của giáo viên.').slice(0, 340);
}

function decodePromptSummary(summary: string): string[] {
  const parts = summary
    .split(' || ')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : ['Hoàn thành bài tập theo hướng dẫn của giáo viên.'];
}

export const VirtualClassroom: React.FC<VirtualClassroomProps> = ({
  user,
  authReady,
  onSignIn,
  pendingDrafts,
  onClearDraft,
  earnedBadges,
  onPracticeAssignment,
  onOpenLabForTopic,
  onOpenGeneratorForTopic,
}) => {
  const [role, setRole] = useState<ClassroomRole>('teacher');

  // Teacher Cloud State (Strictly authenticated teacher's real classrooms)
  const [classrooms, setClassrooms] = useState<ClassroomRecord[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');
  const [assignments, setAssignments] = useState<ApprovedAssignment[]>([]);
  const [roster, setRoster] = useState<RosterStudentRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [loadingClassDetail, setLoadingClassDetail] = useState(false);

  // Teacher Forms
  const [newClassName, setNewClassName] = useState('');
  const [creatingClass, setCreatingClass] = useState(false);
  const [classFeedback, setClassFeedback] = useState('');
  const [classError, setClassError] = useState('');

  // Teacher Add Students (single or bulk)
  const [studentAddMode, setStudentAddMode] = useState<'single' | 'bulk'>('single');
  const [singleStudentName, setSingleStudentName] = useState('');
  const [bulkStudentNames, setBulkStudentNames] = useState('');
  const [addingStudents, setAddingStudents] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);
  const [seedingAssignments, setSeedingAssignments] = useState(false);

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Print modal
  const [printingPack, setPrintingPack] = useState<GeneratedMaterialPack | null>(null);

  // Student Role — Strictly Gated Login (Mã lớp + Mã Học sinh do GV cấp)
  const [studentClassCodeInput, setStudentClassCodeInput] = useState('');
  const [studentSecretCodeInput, setStudentSecretCodeInput] = useState('');
  const [studentLoginError, setStudentLoginError] = useState('');
  const [verifyingStudent, setVerifyingStudent] = useState(false);
  const [studentSession, setStudentSession] = useState<VerifiedAccessSession | null>(null);
  const [studentAssignments, setStudentAssignments] = useState<ApprovedAssignment[]>([]);

  // Student Homework Submission Modal
  const [activeSubmissionAsg, setActiveSubmissionAsg] = useState<ApprovedAssignment | null>(null);
  const [studentAnswers, setStudentAnswers] = useState<Record<number, string>>({});
  const [selfConfidence, setSelfConfidence] = useState<'vung' | 'hoi_nham' | 'can_on'>('vung');
  const [submittingWork, setSubmittingWork] = useState(false);
  const [submissionNotice, setSubmissionNotice] = useState('');

  // Parent Role — Strictly Gated Login (Mã lớp + Mã Phụ huynh do GV cấp)
  const [parentClassCodeInput, setParentClassCodeInput] = useState('');
  const [parentSecretCodeInput, setParentSecretCodeInput] = useState('');
  const [parentLoginError, setParentLoginError] = useState('');
  const [verifyingParent, setVerifyingParent] = useState(false);
  const [parentSession, setParentSession] = useState<VerifiedAccessSession | null>(null);

  const selectedClassroom =
    classrooms.find((c) => c.id === selectedClassroomId) || classrooms[0] || null;

  // Clear all private classroom state whenever user signs out
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setClassrooms([]);
      setSelectedClassroomId('');
      setAssignments([]);
      setRoster([]);
      setStudentSession(null);
      setStudentAssignments([]);
      setParentSession(null);
      setClassFeedback('');
      setClassError('');
    }
  }, [authReady, user]);

  // Helper: sync classroom's approved assignments to /classBoards/{boardKey}
  const syncClassBoard = useCallback(
    async (classroom: ClassroomRecord, approvedList: ApprovedAssignment[]) => {
      if (!user) return;
      const boardKey = buildBoardKey(classroom.joinCode, classroom.id);
      const boardPath = `classBoards/${boardKey}`;
      const boardRef = doc(db, 'classBoards', boardKey);
      const activeApproved = approvedList
        .filter((a) => a.status === 'approved')
        .slice(0, 10);

      const assignmentIds = sanitizeStringArray(activeApproved.map((a) => a.id), 10, 120);
      const assignmentTopics = sanitizeStringArray(activeApproved.map((a) => a.topicId), 10, 40);
      const assignmentTitles = sanitizeStringArray(activeApproved.map((a) => a.title), 10, 140);
      const assignmentStrands = sanitizeStringArray(activeApproved.map((a) => a.strand), 10, 80);
      const assignmentDifficulties = sanitizeStringArray(
        activeApproved.map((a) => a.difficulty),
        10,
        30
      );
      const assignmentPrompts = sanitizeStringArray(
        activeApproved.map((a) => encodePromptSummary(a.questionPrompts)),
        10,
        345
      );

      try {
        const existingSnap = await getDoc(boardRef);
        if (existingSnap.exists()) {
          await updateDoc(boardRef, {
            classroomName: classroom.name.slice(0, 80),
            assignmentIds,
            assignmentTopics,
            assignmentTitles,
            assignmentStrands,
            assignmentDifficulties,
            assignmentPrompts,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(boardRef, {
            boardKey,
            classroomId: classroom.id,
            classroomName: classroom.name.slice(0, 80),
            teacherId: user.uid,
            assignmentIds,
            assignmentTopics,
            assignmentTitles,
            assignmentStrands,
            assignmentDifficulties,
            assignmentPrompts,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, boardPath);
      }
    },
    [user]
  );

  // Load Teacher's Classrooms when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const loadClassrooms = async () => {
      setLoadingCloud(true);
      const classPath = 'classrooms';
      try {
        const qClasses = query(
          collection(db, classPath),
          where('teacherId', '==', user.uid),
          limit(20)
        );
        const snap = await getDocs(qClasses);
        if (cancelled) return;

        const loadedClasses: ClassroomRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            teacherId: String(data.teacherId),
            name: String(data.name),
            grade: Number(data.grade) || 5,
            joinCode: String(data.joinCode || 'SOC500'),
            studentCount: Number(data.studentCount) || 0,
          };
        });
        setClassrooms(loadedClasses);
        setSelectedClassroomId((prev) =>
          loadedClasses.some((c) => c.id === prev) ? prev : loadedClasses[0]?.id || ''
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, classPath);
      } finally {
        if (!cancelled) setLoadingCloud(false);
      }
    };

    loadClassrooms();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Load Selected Classroom's Roster, Assignments, and Latest Student Progress
  const loadClassroomDetails = useCallback(
    async (classroom: ClassroomRecord) => {
      if (!user) return;
      setLoadingClassDetail(true);

      const assignPath = `classrooms/${classroom.id}/assignments`;
      const rosterPath = `classrooms/${classroom.id}/roster`;
      const progPath = `classrooms/${classroom.id}/progress`;
      const boardKey = buildBoardKey(classroom.joinCode, classroom.id);

      let loadedAssign: ApprovedAssignment[] = [];
      let loadedRoster: RosterStudentRecord[] = [];

      // 1. Load Assignments
      try {
        const qAssign = query(
          collection(db, assignPath),
          where('teacherId', '==', user.uid),
          limit(30)
        );
        const assignSnap = await getDocs(qAssign);
        loadedAssign = assignSnap.docs.map((ad) => {
          const adata = ad.data();
          return {
            id: ad.id,
            classroomId: classroom.id,
            topicId: String(adata.topicId || 'g5-hh-01'),
            title: String(adata.title || ''),
            strand: String(adata.strand || 'Hình học và đo lường'),
            difficulty: adata.difficulty || 'thong_hieu',
            materialType: adata.materialType || 'bai_tap',
            status: adata.status || 'approved',
            questionCount: Number(adata.questionCount) || 1,
            questionPrompts: Array.isArray(adata.questionPrompts)
              ? adata.questionPrompts.map(String)
              : [],
            mathValidated: Boolean(adata.mathValidated),
          };
        });
        setAssignments(loadedAssign);
        // Ensure ClassBoard stays synchronized for students
        if (loadedAssign.length > 0) {
          void syncClassBoard(classroom, loadedAssign);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, assignPath);
      }

      // 2. Load Teacher-Managed Roster
      try {
        const qRoster = query(
          collection(db, rosterPath),
          where('teacherId', '==', user.uid),
          limit(100)
        );
        const rosterSnap = await getDocs(qRoster);
        loadedRoster = rosterSnap.docs.map((rd) => {
          const r = rd.data();
          return {
            id: rd.id,
            classroomId: classroom.id,
            teacherId: String(r.teacherId || user.uid),
            joinCode: String(r.joinCode || classroom.joinCode),
            studentName: String(r.studentName || 'Học sinh'),
            studentCode: String(r.studentCode || 'HS-0000'),
            parentCode: String(r.parentCode || 'PH-0000'),
            boardKey: String(r.boardKey || boardKey),
            masteryByTopic: extractMasteryFromDoc(r),
            sessionsThisWeek: Number(r.sessionsThisWeek) || 0,
            weakTopicId: String(r.weakTopicId || 'g5-hh-01'),
            recentMistake: String(r.recentMistake || 'Chưa có bài nộp tuần này.'),
            parentTip: String(
              r.parentTip ||
                'Phụ huynh nhắc con dùng Mã lớp và Mã HS để luyện tập đều đặn trên Socratix nhé!'
            ),
            badges: Array.isArray(r.badges) ? r.badges.map(String) : [],
          };
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, rosterPath);
      }

      // 3. Load Student Progress Submissions & Merge into Roster + Sync Passes
      try {
        const qProg = query(
          collection(db, progPath),
          where('teacherId', '==', user.uid),
          limit(100)
        );
        const progSnap = await getDocs(qProg);

        if (!progSnap.empty && loadedRoster.length > 0) {
          const submissionsByName = new Map<
            string,
            Array<{
              topicId: string;
              score: number;
              mistake: string;
              badges: string[];
              createdMs: number;
            }>
          >();

          progSnap.docs.forEach((pd) => {
            const p = pd.data();
            const key = String(p.studentName || '').trim().toLowerCase();
            if (!key) return;
            const createdMs =
              p.createdAt && typeof p.createdAt.toMillis === 'function'
                ? p.createdAt.toMillis()
                : 0;
            const list = submissionsByName.get(key) || [];
            list.push({
              topicId: sanitizeSafeTopicId(String(p.topicId || 'g5-hh-01')),
              score: clampScore(p.masteryScore),
              mistake: String(p.commonMistake || '').slice(0, 235),
              badges: Array.isArray(p.badges) ? p.badges.map(String) : [],
              createdMs,
            });
            submissionsByName.set(key, list);
          });

          for (let i = 0; i < loadedRoster.length; i++) {
            const st = loadedRoster[i];
            const subs = submissionsByName.get(st.studentName.trim().toLowerCase());
            if (!subs || subs.length === 0) continue;

            subs.sort((a, b) => a.createdMs - b.createdMs);
            const mergedMastery = { ...st.masteryByTopic };
            const badgeSet = new Set<string>(st.badges);
            let latestMistake = st.recentMistake;
            let weakTopic = st.weakTopicId;

            subs.forEach((sub) => {
              mergedMastery[sub.topicId] = sub.score;
              if (sub.mistake) latestMistake = sub.mistake;
              if (sub.score > 0 && sub.score < 75) weakTopic = sub.topicId;
              sub.badges.forEach((b) => badgeSet.add(b));
            });

            // Recompute weakest attempted topic if any
            let lowestScore = 101;
            HEATMAP_TOPICS.forEach((t) => {
              const sc = mergedMastery[t.id] || 0;
              if (sc > 0 && sc < lowestScore) {
                lowestScore = sc;
                weakTopic = t.id;
              }
            });

            const mergedSessions = Math.max(st.sessionsThisWeek, subs.length);
            const mergedBadges = sanitizeStringArray(Array.from(badgeSet), 10, 90);
            const lastSub = subs[subs.length - 1];
            const topicShort = getTopicById(lastSub.topicId).shortTitle;
            const mergedParentTip =
              lastSub.score >= 85
                ? `Tin vui! Con vừa hoàn thành bài ${topicShort} đạt ${lastSub.score}%. Phụ huynh hãy khen ngợi tinh thần tự học của con nhé!`
                : `Con vừa làm bài ${topicShort} (${lastSub.score}%). Phụ huynh có thể cùng con mở Phòng lab 2D ôn lại 5 phút phần ${getTopicById(weakTopic).shortTitle}.`;

            const hasChanged =
              mergedSessions !== st.sessionsThisWeek ||
              latestMistake !== st.recentMistake ||
              weakTopic !== st.weakTopicId ||
              HEATMAP_TOPICS.some(
                (t) => (mergedMastery[t.id] || 0) !== (st.masteryByTopic[t.id] || 0)
              );

            const updatedStudent: RosterStudentRecord = {
              ...st,
              masteryByTopic: mergedMastery,
              sessionsThisWeek: mergedSessions,
              weakTopicId: weakTopic,
              recentMistake: latestMistake.slice(0, 235),
              parentTip: mergedParentTip.slice(0, 315),
              badges: mergedBadges,
            };
            loadedRoster[i] = updatedStudent;

            if (hasChanged) {
              const scoreFields = masteryToScoreFields(mergedMastery);
              try {
                await updateDoc(doc(db, 'classrooms', classroom.id, 'roster', st.id), {
                  ...scoreFields,
                  sessionsThisWeek: mergedSessions,
                  weakTopicId: weakTopic,
                  recentMistake: updatedStudent.recentMistake,
                  parentTip: updatedStudent.parentTip,
                  badges: mergedBadges,
                  updatedAt: serverTimestamp(),
                });
                // Sync to both Student and Parent AccessPasses so Parent view is live
                const passUpdates = {
                  classroomName: classroom.name.slice(0, 80),
                  boardKey,
                  studentName: st.studentName.slice(0, 80),
                  ...scoreFields,
                  sessionsThisWeek: mergedSessions,
                  weakTopicId: weakTopic,
                  recentMistake: updatedStudent.recentMistake,
                  parentTip: updatedStudent.parentTip,
                  badges: mergedBadges,
                  updatedAt: serverTimestamp(),
                };
                const studentPassKey = `${classroom.joinCode}_${st.studentCode}`;
                const parentPassKey = `${classroom.joinCode}_${st.parentCode}`;
                await Promise.all([
                  updateDoc(doc(db, 'accessPasses', studentPassKey), passUpdates).catch(() => {}),
                  updateDoc(doc(db, 'accessPasses', parentPassKey), passUpdates).catch(() => {}),
                ]);
              } catch (syncErr) {
                handleFirestoreError(syncErr, OperationType.UPDATE, `${rosterPath}/${st.id}`);
              }
            }
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, progPath);
      }

      setRoster(loadedRoster);
      setLoadingClassDetail(false);
    },
    [user, syncClassBoard]
  );

  useEffect(() => {
    if (!authReady || !user || !selectedClassroom) {
      setRoster([]);
      setAssignments([]);
      return;
    }
    loadClassroomDetails(selectedClassroom);
  }, [authReady, user, selectedClassroom?.id, loadClassroomDetails]);

  // Teacher: Create a new Classroom
  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = newClassName.trim();
    if (trimmed.length < 2) return;

    setCreatingClass(true);
    setClassFeedback('');
    setClassError('');

    const codeSuffix = Math.floor(100 + Math.random() * 900);
    const joinCode = `SOC5${codeSuffix}`;
    const safeName = trimmed.slice(0, 78);

    const path = 'classrooms';
    try {
      const docRef = await addDoc(collection(db, path), {
        teacherId: user.uid,
        name: safeName,
        grade: 5,
        textbook: 'ket_noi',
        joinCode,
        studentCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const codePath = `classCodes/${joinCode}`;
      try {
        await setDoc(doc(db, 'classCodes', joinCode), {
          joinCode,
          classroomId: docRef.id,
          classroomName: safeName,
          teacherId: user.uid,
          textbook: 'ket_noi',
          createdAt: serverTimestamp(),
        });
      } catch (codeErr) {
        handleFirestoreError(codeErr, OperationType.CREATE, codePath);
      }

      const created: ClassroomRecord = {
        id: docRef.id,
        teacherId: user.uid,
        name: safeName,
        grade: 5,
        joinCode,
        studentCount: 0,
      };
      // Initialize empty ClassBoard so students can immediately read it
      await syncClassBoard(created, []);

      setClassrooms((prev) => [created, ...prev]);
      setSelectedClassroomId(created.id);
      setNewClassName('');
      setClassFeedback(
        `Đã tạo lớp "${safeName}" (Mã lớp: ${joinCode}). Hãy thêm danh sách học sinh bên dưới để cấp Mã HS và Mã PH riêng!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      setClassError('Không thể tạo lớp lúc này. Vui lòng thử lại.');
    } finally {
      setCreatingClass(false);
    }
  };

  // Teacher: Add 1 or Bulk Students & Issue Private HS + PH Codes
  const handleAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedClassroom) return;

    const rawNames =
      studentAddMode === 'single'
        ? [singleStudentName.trim()]
        : bulkStudentNames
            .split(/\r?\n/)
            .map((line) => line.replace(/^\d+[.)\-\s]+/, '').trim())
            .filter(Boolean);

    const validNames = rawNames
      .map((n) => n.slice(0, 78))
      .filter((n) => n.length >= 2);

    if (validNames.length === 0) {
      setClassError('Vui lòng nhập họ tên học sinh (tối thiểu 2 ký tự).');
      return;
    }

    if (roster.length + validNames.length > 60) {
      setClassError('Mỗi lớp hỗ trợ tối đa 60 học sinh.');
      return;
    }

    setAddingStudents(true);
    setClassError('');
    setClassFeedback('');

    const existingCodes = new Set<string>();
    roster.forEach((r) => {
      existingCodes.add(r.studentCode);
      existingCodes.add(r.parentCode);
    });

    const boardKey = buildBoardKey(selectedClassroom.joinCode, selectedClassroom.id);
    const rosterPath = `classrooms/${selectedClassroom.id}/roster`;
    const addedRecords: RosterStudentRecord[] = [];

    try {
      for (const sName of validNames) {
        const studentCode = generateRandomCode('HS', existingCodes);
        const parentCode = generateRandomCode('PH', existingCodes);
        const defaultMistake = 'Chưa có bài nộp tuần này.';
        const defaultTip =
          'Con đã được cô giáo cấp mã tài khoản riêng. Phụ huynh hãy nhắc con đăng nhập bằng Mã lớp và Mã HS để làm bài nhé!';

        const rosterPayload = {
          classroomId: selectedClassroom.id,
          teacherId: user.uid,
          joinCode: selectedClassroom.joinCode,
          studentName: sName,
          studentCode,
          parentCode,
          boardKey,
          scoreDecimal: 0,
          scorePercent: 0,
          scoreTriangle: 0,
          scoreTrapezoid: 0,
          scoreCircle: 0,
          scoreChart: 0,
          sessionsThisWeek: 0,
          weakTopicId: 'g5-hh-01',
          recentMistake: defaultMistake,
          parentTip: defaultTip,
          badges: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const rosterRef = await addDoc(collection(db, rosterPath), rosterPayload);

        const studentPassKey = `${selectedClassroom.joinCode}_${studentCode}`;
        const parentPassKey = `${selectedClassroom.joinCode}_${parentCode}`;

        const basePassPayload = {
          joinCode: selectedClassroom.joinCode,
          classroomId: selectedClassroom.id,
          classroomName: selectedClassroom.name.slice(0, 80),
          teacherId: user.uid,
          boardKey,
          studentId: rosterRef.id,
          studentName: sName,
          scoreDecimal: 0,
          scorePercent: 0,
          scoreTriangle: 0,
          scoreTrapezoid: 0,
          scoreCircle: 0,
          scoreChart: 0,
          sessionsThisWeek: 0,
          weakTopicId: 'g5-hh-01',
          recentMistake: defaultMistake,
          parentTip: defaultTip,
          badges: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await Promise.all([
          setDoc(doc(db, 'accessPasses', studentPassKey), {
            ...basePassPayload,
            passKey: studentPassKey,
            role: 'student',
            accessCode: studentCode,
          }),
          setDoc(doc(db, 'accessPasses', parentPassKey), {
            ...basePassPayload,
            passKey: parentPassKey,
            role: 'parent',
            accessCode: parentCode,
          }),
        ]);

        addedRecords.push({
          id: rosterRef.id,
          classroomId: selectedClassroom.id,
          teacherId: user.uid,
          joinCode: selectedClassroom.joinCode,
          studentName: sName,
          studentCode,
          parentCode,
          boardKey,
          masteryByTopic: {
            'g5-sp-03': 0,
            'g5-sp-04': 0,
            'g5-hh-01': 0,
            'g5-hh-02': 0,
            'g5-hh-03': 0,
            'g5-tk-01': 0,
          },
          sessionsThisWeek: 0,
          weakTopicId: 'g5-hh-01',
          recentMistake: defaultMistake,
          parentTip: defaultTip,
          badges: [],
        });
      }

      const nextCount = roster.length + addedRecords.length;
      await updateDoc(doc(db, 'classrooms', selectedClassroom.id), {
        studentCount: Math.min(100, nextCount),
        updatedAt: serverTimestamp(),
      });

      setRoster((prev) => [...addedRecords, ...prev]);
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === selectedClassroom.id ? { ...c, studentCount: Math.min(100, nextCount) } : c
        )
      );
      setSingleStudentName('');
      setBulkStudentNames('');
      setClassFeedback(
        addedRecords.length === 1
          ? `Đã thêm "${addedRecords[0].studentName}" · Mã HS: ${addedRecords[0].studentCode} · Mã PH: ${addedRecords[0].parentCode}`
          : `Đã thêm ${addedRecords.length} học sinh và cấp đầy đủ Mã Học sinh + Mã Phụ huynh riêng!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, rosterPath);
      setClassError('Có lỗi khi lưu danh sách học sinh. Vui lòng thử lại.');
    } finally {
      setAddingStudents(false);
    }
  };

  // Teacher: Delete student & revoke both HS and PH access passes
  const handleDeleteStudent = async (st: RosterStudentRecord) => {
    if (!user || !selectedClassroom) return;
    setDeletingStudentId(st.id);
    setClassError('');

    const rosterDocPath = `classrooms/${selectedClassroom.id}/roster/${st.id}`;
    try {
      const studentPassKey = `${st.joinCode}_${st.studentCode}`;
      const parentPassKey = `${st.joinCode}_${st.parentCode}`;
      await Promise.all([
        deleteDoc(doc(db, 'classrooms', selectedClassroom.id, 'roster', st.id)),
        deleteDoc(doc(db, 'accessPasses', studentPassKey)).catch(() => {}),
        deleteDoc(doc(db, 'accessPasses', parentPassKey)).catch(() => {}),
      ]);

      const nextCount = Math.max(0, roster.length - 1);
      await updateDoc(doc(db, 'classrooms', selectedClassroom.id), {
        studentCount: nextCount,
        updatedAt: serverTimestamp(),
      });

      setRoster((prev) => prev.filter((item) => item.id !== st.id));
      setClassrooms((prev) =>
        prev.map((c) => (c.id === selectedClassroom.id ? { ...c, studentCount: nextCount } : c))
      );
      setClassFeedback(`Đã xóa "${st.studentName}" và thu hồi Mã HS (${st.studentCode}) / Mã PH (${st.parentCode}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, rosterDocPath);
      setClassError('Không thể xóa học sinh lúc này.');
    } finally {
      setDeletingStudentId(null);
    }
  };

  // Teacher: Add 2 starter Grade 5 assignments to a new classroom
  const handleSeedStarterAssignments = async () => {
    if (!user || !selectedClassroom) return;
    setSeedingAssignments(true);
    setClassError('');
    const path = `classrooms/${selectedClassroom.id}/assignments`;
    const createdList: ApprovedAssignment[] = [];

    try {
      for (const item of STARTER_GRADE5_ASSIGNMENTS) {
        const docRef = await addDoc(collection(db, path), {
          classroomId: selectedClassroom.id,
          teacherId: user.uid,
          topicId: item.topicId,
          title: item.title,
          strand: item.strand,
          difficulty: item.difficulty,
          materialType: item.materialType,
          status: 'approved',
          questionCount: item.questionPrompts.length,
          questionPrompts: item.questionPrompts,
          mathValidated: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdList.push({
          id: docRef.id,
          classroomId: selectedClassroom.id,
          topicId: item.topicId,
          title: item.title,
          strand: item.strand,
          difficulty: item.difficulty,
          materialType: item.materialType,
          status: 'approved',
          questionCount: item.questionPrompts.length,
          questionPrompts: item.questionPrompts,
          mathValidated: true,
        });
      }
      const nextAssignments = [...createdList, ...assignments];
      setAssignments(nextAssignments);
      await syncClassBoard(selectedClassroom, nextAssignments);
      setClassFeedback(`Đã thêm 2 phiếu bài tập chuẩn Khối 5 cho ${selectedClassroom.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      setClassError('Không thể thêm phiếu bài tập mẫu.');
    } finally {
      setSeedingAssignments(false);
    }
  };

  // Teacher: Approve pending AI draft & sync to ClassBoard
  const handleApproveDraft = async (draft: GeneratedMaterialPack, index: number) => {
    if (!user || !selectedClassroom) {
      setClassError('Cô vui lòng tạo hoặc chọn 1 lớp học trước khi duyệt & giao bài.');
      return;
    }

    const prompts = draft.questions.slice(0, 10).map((q) => q.prompt.slice(0, 320));
    const safeTitle = draft.title.slice(0, 138);
    const path = `classrooms/${selectedClassroom.id}/assignments`;

    try {
      const docRef = await addDoc(collection(db, path), {
        classroomId: selectedClassroom.id,
        teacherId: user.uid,
        topicId: sanitizeSafeTopicId(draft.topicId),
        title: safeTitle,
        strand: draft.strand.slice(0, 78),
        difficulty: draft.difficulty,
        materialType: draft.materialType,
        status: 'approved',
        questionCount: prompts.length,
        questionPrompts: prompts,
        mathValidated: Boolean(draft.allValidated),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const approved: ApprovedAssignment = {
        id: docRef.id,
        classroomId: selectedClassroom.id,
        topicId: draft.topicId,
        title: safeTitle,
        strand: draft.strand,
        difficulty: draft.difficulty,
        materialType: draft.materialType,
        status: 'approved',
        questionCount: prompts.length,
        questionPrompts: prompts,
        mathValidated: Boolean(draft.allValidated),
      };
      const nextAssignments = [approved, ...assignments];
      setAssignments(nextAssignments);
      await syncClassBoard(selectedClassroom, nextAssignments);
      onClearDraft(index);
      setClassFeedback(`Đã duyệt và giao "${safeTitle}" cho ${selectedClassroom.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      setClassError('Không thể duyệt bài lúc này.');
    }
  };

  // Student Role: Verify Mã lớp + Mã Học sinh against Firestore /accessPasses
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentLoginError('');
    setSubmissionNotice('');

    if (!user) {
      setStudentLoginError('Vui lòng bấm "Đăng nhập Google" ở Bước 1 trước khi nhập mã của cô giáo.');
      return;
    }

    const joinCode = studentClassCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const hsCode = studentSecretCodeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

    if (!joinCode || !hsCode) {
      setStudentLoginError('Vui lòng nhập đầy đủ Mã lớp và Mã Học sinh do cô giáo cấp.');
      return;
    }

    if (!hsCode.startsWith('HS-')) {
      setStudentLoginError('Mã Học sinh phải bắt đầu bằng "HS-" (ví dụ: HS-7K4M). Nếu là Mã Phụ huynh (PH-...), vui lòng chuyển sang mục Phụ huynh.');
      return;
    }

    const passKey = `${joinCode}_${hsCode}`;
    if (!/^[A-Z0-9_-]{11,30}$/.test(passKey)) {
      setStudentLoginError('Định dạng Mã lớp hoặc Mã Học sinh chưa hợp lệ. Hãy kiểm tra lại phiếu mã của cô giáo.');
      return;
    }

    setVerifyingStudent(true);
    const passPath = `accessPasses/${passKey}`;
    try {
      const snap = await getDoc(doc(db, 'accessPasses', passKey));
      if (!snap.exists()) {
        setStudentLoginError(
          `Không tìm thấy Mã Học sinh "${hsCode}" trong lớp "${joinCode}". Con kiểm tra lại đúng mã cô giáo đã gửi nhé!`
        );
        setVerifyingStudent(false);
        return;
      }

      const data = snap.data();
      if (data.role !== 'student') {
        setStudentLoginError('Mã này không phải Mã Học sinh. Vui lòng nhập đúng Mã HS-... do cô giáo cấp.');
        setVerifyingStudent(false);
        return;
      }

      const session: VerifiedAccessSession = {
        passKey,
        role: 'student',
        joinCode: String(data.joinCode),
        accessCode: String(data.accessCode),
        classroomId: String(data.classroomId),
        classroomName: String(data.classroomName),
        teacherId: String(data.teacherId),
        boardKey: String(data.boardKey),
        studentId: String(data.studentId),
        studentName: String(data.studentName),
        masteryByTopic: extractMasteryFromDoc(data),
        sessionsThisWeek: Number(data.sessionsThisWeek) || 0,
        weakTopicId: String(data.weakTopicId || 'g5-hh-01'),
        recentMistake: String(data.recentMistake || ''),
        parentTip: String(data.parentTip || ''),
        badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
      };

      // Load class assignments from exact-key ClassBoard
      const boardPath = `classBoards/${session.boardKey}`;
      const loadedAsgs: ApprovedAssignment[] = [];
      try {
        const boardSnap = await getDoc(doc(db, 'classBoards', session.boardKey));
        if (boardSnap.exists()) {
          const b = boardSnap.data();
          const ids: string[] = Array.isArray(b.assignmentIds) ? b.assignmentIds.map(String) : [];
          const topics: string[] = Array.isArray(b.assignmentTopics) ? b.assignmentTopics.map(String) : [];
          const titles: string[] = Array.isArray(b.assignmentTitles) ? b.assignmentTitles.map(String) : [];
          const strands: string[] = Array.isArray(b.assignmentStrands) ? b.assignmentStrands.map(String) : [];
          const diffs: string[] = Array.isArray(b.assignmentDifficulties) ? b.assignmentDifficulties.map(String) : [];
          const prompts: string[] = Array.isArray(b.assignmentPrompts) ? b.assignmentPrompts.map(String) : [];

          ids.forEach((id, idx) => {
            const decoded = decodePromptSummary(prompts[idx] || '');
            loadedAsgs.push({
              id,
              classroomId: session.classroomId,
              topicId: topics[idx] || 'g5-hh-01',
              title: titles[idx] || 'Phiếu luyện tập Toán Lớp 5',
              strand: strands[idx] || 'Hình học và đo lường',
              difficulty: (diffs[idx] as ApprovedAssignment['difficulty']) || 'thong_hieu',
              materialType: 'bai_tap',
              status: 'approved',
              questionCount: decoded.length,
              questionPrompts: decoded,
              mathValidated: true,
            });
          });
        }
      } catch (boardErr) {
        handleFirestoreError(boardErr, OperationType.GET, boardPath);
      }

      setStudentSession(session);
      setStudentAssignments(loadedAsgs);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, passPath);
      setStudentLoginError('Không thể xác thực mã lúc này. Vui lòng thử lại.');
    } finally {
      setVerifyingStudent(false);
    }
  };

  // Student Role: Submit Homework to Firestore /classrooms/{id}/progress
  const handleSubmitStudentWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubmissionAsg || !studentSession || !user) return;
    setSubmittingWork(true);
    setSubmissionNotice('');

    const answeredCount = activeSubmissionAsg.questionPrompts.filter(
      (_, idx) => (studentAnswers[idx] || '').trim().length > 0
    ).length;
    const completionRatio =
      activeSubmissionAsg.questionPrompts.length > 0
        ? answeredCount / activeSubmissionAsg.questionPrompts.length
        : 1;

    const baseScore =
      selfConfidence === 'vung' ? 92 : selfConfidence === 'hoi_nham' ? 74 : 58;
    const finalScore = Math.max(
      35,
      Math.min(100, Math.round(baseScore * Math.max(0.5, completionRatio)))
    );
    const topicNode = getTopicById(activeSubmissionAsg.topicId);
    const detectedMistake =
      finalScore >= 85
        ? `Hoàn thành tốt chủ đề ${topicNode.shortTitle} (${finalScore}%).`
        : topicNode.commonMistake;
    const earned = finalScore >= 85 ? 'Tự sửa lỗi xuất sắc' : 'Kiên trì Socratic';

    const progPath = `classrooms/${studentSession.classroomId}/progress`;
    try {
      await addDoc(collection(db, progPath), {
        classroomId: studentSession.classroomId,
        teacherId: studentSession.teacherId,
        studentUid: user.uid,
        studentName: studentSession.studentName.slice(0, 78),
        topicId: sanitizeSafeTopicId(activeSubmissionAsg.topicId),
        masteryScore: finalScore,
        commonMistake: detectedMistake.slice(0, 235),
        status: finalScore >= 85 ? 'mastered' : 'in_progress',
        badges: [earned],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Update local session badges & score immediately
      setStudentSession((prev) => {
        if (!prev) return null;
        const nextBadges = prev.badges.includes(earned) ? prev.badges : [earned, ...prev.badges];
        return {
          ...prev,
          masteryByTopic: {
            ...prev.masteryByTopic,
            [activeSubmissionAsg.topicId]: finalScore,
          },
          sessionsThisWeek: prev.sessionsThisWeek + 1,
          badges: nextBadges,
        };
      });

      // If teacher is testing on her own account, immediately refresh teacher roster sync
      if (selectedClassroom && selectedClassroom.id === studentSession.classroomId) {
        void loadClassroomDetails(selectedClassroom);
      }

      setActiveSubmissionAsg(null);
      setStudentAnswers({});
      setSubmissionNotice(
        `Chúc mừng ${studentSession.studentName} đã nộp bài "${activeSubmissionAsg.title}" (${finalScore}%)! Kết quả đã gửi về cho cô giáo và báo cáo phụ huynh.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, progPath);
      setSubmissionNotice('Không thể gửi bài nộp lúc này. Vui lòng thử lại.');
    } finally {
      setSubmittingWork(false);
    }
  };

  // Parent Role: Verify Mã lớp + Mã Phụ huynh against Firestore /accessPasses
  const handleParentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentLoginError('');

    if (!user) {
      setParentLoginError('Vui lòng bấm "Đăng nhập Google" ở Bước 1 để tra cứu bảo mật.');
      return;
    }

    const joinCode = parentClassCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const phCode = parentSecretCodeInput.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

    if (!joinCode || !phCode) {
      setParentLoginError('Vui lòng nhập đầy đủ Mã lớp và Mã Phụ huynh riêng do giáo viên chủ nhiệm cấp.');
      return;
    }

    if (!phCode.startsWith('PH-')) {
      setParentLoginError('Mã Phụ huynh phải bắt đầu bằng "PH-" (ví dụ: PH-9R2W). Nếu là Mã Học sinh (HS-...), vui lòng chọn mục Học sinh.');
      return;
    }

    const passKey = `${joinCode}_${phCode}`;
    if (!/^[A-Z0-9_-]{11,30}$/.test(passKey)) {
      setParentLoginError('Định dạng Mã lớp hoặc Mã Phụ huynh chưa hợp lệ.');
      return;
    }

    setVerifyingParent(true);
    const passPath = `accessPasses/${passKey}`;
    try {
      const snap = await getDoc(doc(db, 'accessPasses', passKey));
      if (!snap.exists()) {
        setParentLoginError(
          `Không tìm thấy Mã Phụ huynh "${phCode}" trong lớp "${joinCode}". Phụ huynh vui lòng kiểm tra lại đúng mã riêng cô giáo đã gửi.`
        );
        setVerifyingParent(false);
        return;
      }

      const data = snap.data();
      if (data.role !== 'parent') {
        setParentLoginError('Mã này không phải Mã Phụ huynh. Vui lòng nhập đúng Mã PH-... do giáo viên cấp.');
        setVerifyingParent(false);
        return;
      }

      const session: VerifiedAccessSession = {
        passKey,
        role: 'parent',
        joinCode: String(data.joinCode),
        accessCode: String(data.accessCode),
        classroomId: String(data.classroomId),
        classroomName: String(data.classroomName),
        teacherId: String(data.teacherId),
        boardKey: String(data.boardKey),
        studentId: String(data.studentId),
        studentName: String(data.studentName),
        masteryByTopic: extractMasteryFromDoc(data),
        sessionsThisWeek: Number(data.sessionsThisWeek) || 0,
        weakTopicId: String(data.weakTopicId || 'g5-hh-01'),
        recentMistake: String(data.recentMistake || 'Chưa có bài nộp tuần này.'),
        parentTip: String(
          data.parentTip ||
            'Phụ huynh nhắc con đăng nhập bằng Mã lớp và Mã HS để luyện tập mỗi ngày nhé!'
        ),
        badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
      };

      // Also merge any same-device recent submissions made by this Google account for this child
      try {
        const progPath = `classrooms/${session.classroomId}/progress`;
        const qOwnProg = query(
          collection(db, progPath),
          where('studentUid', '==', user.uid),
          limit(25)
        );
        const ownSnap = await getDocs(qOwnProg);
        let extraSessions = 0;
        ownSnap.docs.forEach((pd) => {
          const p = pd.data();
          if (String(p.studentName || '').trim().toLowerCase() === session.studentName.trim().toLowerCase()) {
            const tId = sanitizeSafeTopicId(String(p.topicId || 'g5-hh-01'));
            const sc = clampScore(p.masteryScore);
            session.masteryByTopic[tId] = sc;
            if (p.commonMistake) session.recentMistake = String(p.commonMistake);
            if (sc > 0 && sc < 75) session.weakTopicId = tId;
            extraSessions += 1;
          }
        });
        if (extraSessions > session.sessionsThisWeek) {
          session.sessionsThisWeek = extraSessions;
        }
      } catch {
        // Ignore if user has no personal progress docs in this classroom
      }

      setParentSession(session);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, passPath);
      setParentLoginError('Không thể tra cứu lúc này. Vui lòng thử lại.');
    } finally {
      setVerifyingParent(false);
    }
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored gracefully
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
  };

  const buildZaloInviteMessage = (st: RosterStudentRecord, classroomName: string) => {
    const appOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://socratix-lvt.vercel.app';
    return [
      `[SOCRATIX · ${classroomName}]`,
      `Thông tin đăng nhập của em ${st.studentName}:`,
      `• Link truy cập: ${appOrigin}`,
      `• Mã lớp: ${st.joinCode}`,
      `• Mã Học sinh (con vào làm bài): ${st.studentCode}`,
      `• Mã Phụ huynh (ba mẹ xem báo cáo riêng): ${st.parentCode}`,
      `(Lưu ý: Bảo mật mã riêng của gia đình để đảm bảo quyền riêng tư của con.)`,
    ].join('\n');
  };

  const openPrintForAssignment = (asg: ApprovedAssignment) => {
    const topic = getTopicById(asg.topicId);
    const pack: GeneratedMaterialPack = {
      title: asg.title,
      summary: `Phiếu bài tập chuẩn CT GDPT 2018 · Chủ đề ${topic.title}`,
      topicId: asg.topicId,
      strand: asg.strand,
      materialType: asg.materialType,
      difficulty: asg.difficulty,
      allValidated: asg.mathValidated,
      questions: asg.questionPrompts.map((p, idx) => ({
        id: `${asg.id}-q${idx + 1}`,
        prompt: p,
        level: asg.difficulty,
        formulaUsed: topic.keyFormulas[0] || 'Vận dụng quy tắc Toán Lớp 5',
        socraticStep1: 'Đề bài cho biết những số đo nào và yêu cầu tìm gì?',
        socraticStep2: `Con kiểm tra đơn vị đo và áp dụng công thức: ${topic.keyFormulas[0] || ''}`,
        expectedAnswer: 'Giáo viên đối chiếu theo lời giải học sinh',
        unit: '',
        geometryType:
          asg.topicId === 'g5-hh-01'
            ? 'triangle'
            : asg.topicId === 'g5-hh-02'
              ? 'trapezoid'
              : asg.topicId === 'g5-hh-03'
                ? 'circle'
                : 'none',
        validationChecks: ['Đã duyệt giao lớp'],
        mathValidated: true,
      })),
    };
    setPrintingPack(pack);
  };

  const scoreLabel = (score: number) => {
    if (score <= 0) return { text: 'Chưa làm', cls: 'bg-slate-50 text-slate-500 border-slate-200' };
    if (score >= 85) return { text: 'Vững', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    if (score >= 65) return { text: 'Cần ôn', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    return { text: 'Hổng nền', cls: 'bg-red-50 text-red-800 border-red-200' };
  };

  const studentUnlockedBadges = Array.from(
    new Set([...earnedBadges, ...(studentSession?.badges || [])])
  );

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-semibold text-indigo-700 mb-1">
            Lớp học ảo · Khối 5 · Bảo mật theo mã riêng
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            {role === 'teacher'
              ? 'Cổng quản lý Giáo viên'
              : role === 'student'
                ? 'Cổng học tập Học sinh'
                : 'Cổng tra cứu Phụ huynh'}
          </h2>
        </div>

        {/* 3-Role Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0">
          {(
            [
              { id: 'teacher', label: 'Giáo viên' },
              { id: 'student', label: 'Học sinh' },
              { id: 'parent', label: 'Phụ huynh' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRole(r.id)}
              className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                role === r.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================
          ROLE 1: TEACHER PORTAL (Strictly requires Teacher Google Auth)
          ============================================================ */}
      {role === 'teacher' && (
        <div className="space-y-6">
          {!user ? (
            <div className="max-w-xl mx-auto bg-white border border-[#CFE4F7] rounded-2xl p-7 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EBF4FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6 text-[#1E6FD9]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0F294A]">
                    Đăng nhập tài khoản Giáo viên
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Khu vực quản lý lớp học, danh sách học sinh, cấp <strong>Mã Học sinh (HS-...)</strong> &amp; <strong>Mã Phụ huynh (PH-...)</strong> và theo dõi điểm số chỉ mở sau khi giáo viên đăng nhập.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-sm text-slate-700 space-y-1.5">
                <div className="font-bold text-slate-900">Quy trình bảo mật 3 đối tượng trên Socratix:</div>
                <p>1. <strong>Giáo viên</strong> đăng nhập Google, tạo lớp và thêm danh sách học sinh.</p>
                <p>2. Hệ thống tự động cấp <strong>Mã Học sinh</strong> và <strong>Mã Phụ huynh</strong> riêng cho từng em.</p>
                <p>3. <strong>Học sinh</strong> và <strong>Phụ huynh</strong> chỉ xem được đúng dữ liệu của mình khi có mã cô giáo cấp.</p>
              </div>

              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 text-base font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] rounded-xl transition-colors cursor-pointer"
              >
                <LogIn className="w-5 h-5" />
                Đăng nhập Google (Dành cho Giáo viên)
              </button>
            </div>
          ) : (
            <>
              {classFeedback && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm font-semibold text-emerald-800 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    {classFeedback}
                  </span>
                  <button
                    type="button"
                    onClick={() => setClassFeedback('')}
                    className="text-emerald-700 hover:text-emerald-900"
                    aria-label="Đóng thông báo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {classError && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm font-semibold text-amber-900 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    {classError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setClassError('')}
                    className="text-amber-800 hover:text-amber-950"
                    aria-label="Đóng cảnh báo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 4 cols: Classroom Management */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#1E6FD9]" />
                      Lớp học của cô
                    </h3>
                    {loadingCloud && <Loader2 className="w-4 h-4 animate-spin text-[#1E6FD9]" />}
                  </div>

                  {classrooms.length === 0 ? (
                    <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 text-sm text-slate-700 leading-relaxed">
                      Cô chưa có lớp học nào. Hãy nhập tên lớp bên dưới để tạo lớp đầu tiên và bắt đầu cấp mã cho Học sinh, Phụ huynh.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {classrooms.map((cls) => (
                        <div
                          key={cls.id}
                          onClick={() => setSelectedClassroomId(cls.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setSelectedClassroomId(cls.id);
                          }}
                          className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                            selectedClassroom?.id === cls.id
                              ? 'bg-[#EBF4FF] border-[#1E6FD9]'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-[15px] font-bold text-slate-900">{cls.name}</div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyText(`cls-${cls.joinCode}`, cls.joinCode);
                              }}
                              title="Sao chép Mã lớp"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#1E6FD9] text-xs font-mono font-bold text-[#1E6FD9]"
                            >
                              {cls.joinCode}
                              {copiedKey === `cls-${cls.joinCode}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="text-sm text-slate-600 mt-1 font-mono tabular-nums">
                            {cls.studentCount} học sinh đã cấp mã
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleCreateClassroom} className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="text-sm font-bold text-slate-900">Tạo lớp học mới</div>
                    <input
                      type="text"
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      maxLength={78}
                      placeholder="Ví dụ: Lớp 5/3 · TH Lê Văn Tám"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={creatingClass || newClassName.trim().length < 2}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {creatingClass ? 'Đang tạo lớp...' : 'Tạo lớp Khối 5'}
                    </button>
                  </form>
                </div>

                {/* Right 8 cols: Assignments & AI Draft Approval */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Phiếu bài tập &amp; Duyệt học liệu AI
                        {selectedClassroom ? ` · ${selectedClassroom.name}` : ''}
                      </h3>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Chỉ học sinh có <strong>Mã lớp + Mã HS</strong> của lớp này mới xem và nộp được các phiếu đã duyệt.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedClassroom && (
                        <button
                          type="button"
                          onClick={() => loadClassroomDetails(selectedClassroom)}
                          disabled={loadingClassDetail}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
                        >
                          <RefreshCw className={`w-4 h-4 ${loadingClassDetail ? 'animate-spin' : ''}`} />
                          Đồng bộ bài nộp
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenGeneratorForTopic('g5-hh-02')}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1E6FD9] bg-[#EBF4FF] border border-[#BFDBFE] hover:bg-sky-100 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        Tạo thêm bài AI
                      </button>
                    </div>
                  </div>

                  {!selectedClassroom ? (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-600">
                      Hãy tạo lớp học ở cột bên trái để bắt đầu giao bài và cấp mã học sinh.
                    </div>
                  ) : (
                    <>
                      {/* Pending AI Drafts */}
                      {pendingDrafts.length > 0 && (
                        <div className="space-y-3">
                          <div className="text-sm font-bold text-amber-800">
                            Chờ cô duyệt ({pendingDrafts.length})
                          </div>
                          {pendingDrafts.map((draft, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div>
                                <div className="text-sm text-amber-800 font-medium">
                                  {draft.strand} · {draft.questions.length} câu hỏi
                                </div>
                                <div className="text-base font-bold text-slate-900 mt-0.5">{draft.title}</div>
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setPrintingPack(draft)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl cursor-pointer"
                                >
                                  <Printer className="w-4 h-4" />
                                  In PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveDraft(draft, idx)}
                                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Duyệt &amp; Giao
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Approved Assignments List */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-bold text-slate-900">
                            Bài đã giao cho {selectedClassroom.name} ({assignments.length})
                          </div>
                          {assignments.length === 0 && (
                            <button
                              type="button"
                              onClick={handleSeedStarterAssignments}
                              disabled={seedingAssignments}
                              className="text-sm font-semibold text-[#1E6FD9] hover:underline cursor-pointer"
                            >
                              {seedingAssignments ? 'Đang thêm...' : '+ Thêm 2 phiếu chuẩn Khối 5'}
                            </button>
                          )}
                        </div>

                        {assignments.length === 0 ? (
                          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <span>Lớp chưa có phiếu bài tập nào. Cô có thể tạo mới bằng AI hoặc thêm nhanh 2 phiếu chuẩn Khối 5.</span>
                            <button
                              type="button"
                              onClick={handleSeedStarterAssignments}
                              disabled={seedingAssignments}
                              className="px-4 py-2 text-sm font-semibold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl shrink-0 cursor-pointer"
                            >
                              {seedingAssignments ? 'Đang thêm...' : 'Thêm 2 phiếu Khối 5'}
                            </button>
                          </div>
                        ) : (
                          assignments.map((asg) => (
                            <div
                              key={asg.id}
                              className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div>
                                <div className="text-sm text-slate-500 flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[#1E6FD9]">{asg.strand}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{asg.questionCount} câu</span>
                                </div>
                                <div className="text-base font-bold text-slate-900 mt-1">{asg.title}</div>
                              </div>
                              <div className="flex items-center gap-4 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openPrintForAssignment(asg)}
                                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                                >
                                  <Printer className="w-4 h-4" />
                                  In PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPracticeAssignment(
                                      asg.topicId,
                                      asg.questionPrompts[0] || getTopicById(asg.topicId).sampleProblem
                                    )
                                  }
                                  className="text-sm font-semibold text-[#1E6FD9] hover:text-[#1657B5] whitespace-nowrap cursor-pointer"
                                >
                                  Xem thử →
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Teacher Roster & Code Issuer + Knowledge Gap Heatmap */}
              {selectedClassroom && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <KeyRound className="w-5 h-5 text-[#1E6FD9]" />
                        Danh sách học sinh, Cấp mã đăng nhập &amp; Bản đồ kiến thức · {selectedClassroom.name}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1">
                        Mã lớp hiện tại: <strong className="font-mono text-[#1E6FD9]">{selectedClassroom.joinCode}</strong>. Thêm học sinh để tự động cấp <strong>Mã HS</strong> (cho con làm bài) và <strong>Mã PH</strong> (cho ba mẹ xem báo cáo riêng).
                      </p>
                    </div>
                    <div className="text-sm text-slate-600 flex items-center gap-3 shrink-0">
                      <span className="text-emerald-800 font-semibold">≥ 85%: Vững</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 font-semibold">65–84%: Cần ôn</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-red-800 font-semibold">&lt; 65%: Hổng nền</span>
                    </div>
                  </div>

                  {/* Add Student Form (Single or Bulk List) */}
                  <form
                    onSubmit={handleAddStudents}
                    className="bg-[#F5F9FF] border border-[#CFE4F7] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm font-bold text-[#0F294A] flex items-center gap-2">
                        <UserPlus className="w-4 h-4 text-[#1E6FD9]" />
                        Thêm học sinh &amp; Tạo mã tự động cho {selectedClassroom.name}
                      </div>
                      <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setStudentAddMode('single')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                            studentAddMode === 'single'
                              ? 'bg-[#1E6FD9] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Thêm từng em
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentAddMode('bulk')}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                            studentAddMode === 'bulk'
                              ? 'bg-[#1E6FD9] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Dán danh sách cả lớp
                        </button>
                      </div>
                    </div>

                    {studentAddMode === 'single' ? (
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          value={singleStudentName}
                          onChange={(e) => setSingleStudentName(e.target.value)}
                          maxLength={78}
                          placeholder="Nhập họ tên học sinh (Ví dụ: Nguyễn Minh Anh)"
                          className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:border-[#1E6FD9] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={addingStudents || singleStudentName.trim().length < 2}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          {addingStudents ? 'Đang tạo mã...' : 'Thêm & Cấp mã'}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <textarea
                          rows={4}
                          value={bulkStudentNames}
                          onChange={(e) => setBulkStudentNames(e.target.value)}
                          placeholder={'Dán danh sách học sinh từ Excel / VnEdu (mỗi dòng 1 họ tên), ví dụ:\nNguyễn Minh Anh\nTrần Gia Bảo\nLê Khánh Linh'}
                          className="w-full px-4 py-3 text-sm bg-white border border-slate-200 rounded-xl focus:border-[#1E6FD9] focus:outline-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={addingStudents || bulkStudentNames.trim().length < 2}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            {addingStudents ? 'Đang cấp mã hàng loạt...' : 'Tạo mã cho tất cả'}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>

                  {/* Roster & Heatmap Table */}
                  {loadingClassDetail ? (
                    <div className="py-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#1E6FD9]" />
                      Đang tải danh sách học sinh và kết quả...
                    </div>
                  ) : roster.length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center space-y-2">
                      <p className="text-base font-bold text-slate-900">
                        Lớp {selectedClassroom.name} chưa có học sinh nào được cấp mã
                      </p>
                      <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                        Hãy thêm họ tên học sinh ở khung phía trên. Hệ thống sẽ tạo ngay <strong>Mã Học sinh (HS-...)</strong> và <strong>Mã Phụ huynh (PH-...)</strong> riêng cho từng em kèm mẫu tin nhắn gửi qua Zalo.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[1020px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                            <th className="py-3 pr-3 font-semibold">Học sinh</th>
                            <th className="py-3 px-2 font-semibold">Mã HS</th>
                            <th className="py-3 px-2 font-semibold">Mã PH</th>
                            <th className="py-3 px-2 font-semibold">Gửi Zalo</th>
                            {HEATMAP_TOPICS.map((t) => (
                              <th key={t.id} className="py-3 px-1.5 font-semibold text-center">
                                {t.label}
                              </th>
                            ))}
                            <th className="py-3 pl-3 font-semibold">Nhận xét / Hỗ trợ</th>
                            <th className="py-3 pl-2 font-semibold text-right">Xóa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {roster.map((st) => (
                            <tr key={st.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 pr-3 font-bold text-slate-900 whitespace-nowrap">
                                {st.studentName}
                              </td>
                              <td className="py-3 px-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(`hs-${st.id}`, st.studentCode)}
                                  title="Sao chép Mã Học sinh"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EBF4FF] hover:bg-sky-100 text-[#0F294A] font-mono text-xs font-bold transition-colors cursor-pointer"
                                >
                                  <span>{st.studentCode}</span>
                                  {copiedKey === `hs-${st.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-[#1E6FD9]" />
                                  )}
                                </button>
                              </td>
                              <td className="py-3 px-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(`ph-${st.id}`, st.parentCode)}
                                  title="Sao chép Mã Phụ huynh"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-mono text-xs font-bold transition-colors cursor-pointer"
                                >
                                  <span>{st.parentCode}</span>
                                  {copiedKey === `ph-${st.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-emerald-700" />
                                  )}
                                </button>
                              </td>
                              <td className="py-3 px-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyText(
                                      `zalo-${st.id}`,
                                      buildZaloInviteMessage(st, selectedClassroom.name)
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#1E6FD9] text-xs font-semibold text-slate-700 hover:text-[#1E6FD9] transition-colors cursor-pointer"
                                >
                                  {copiedKey === `zalo-${st.id}` ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      Đã chép
                                    </>
                                  ) : (
                                    <>
                                      <Share2 className="w-3.5 h-3.5" />
                                      Phiếu mã
                                    </>
                                  )}
                                </button>
                              </td>
                              {HEATMAP_TOPICS.map((t) => {
                                const score = st.masteryByTopic[t.id] || 0;
                                const state = scoreLabel(score);
                                return (
                                  <td key={t.id} className="py-3 px-1.5 text-center">
                                    <span
                                      className={`inline-block min-w-[50px] px-2 py-1 rounded-lg border font-mono text-xs font-bold tabular-nums ${state.cls}`}
                                    >
                                      {score > 0 ? `${score}%` : '—'}
                                    </span>
                                  </td>
                                );
                              })}
                              <td className="py-3.5 pl-3 max-w-[210px]">
                                <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                                  {st.recentMistake}
                                </p>
                                {st.sessionsThisWeek > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenGeneratorForTopic(st.weakTopicId)}
                                    className="text-xs text-[#1E6FD9] hover:underline font-semibold mt-1 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    Phiếu ôn {getTopicById(st.weakTopicId).shortTitle}
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                              </td>
                              <td className="py-3 pl-2 text-right">
                                <button
                                  type="button"
                                  disabled={deletingStudentId === st.id}
                                  onClick={() => handleDeleteStudent(st)}
                                  title="Xóa học sinh và thu hồi mã"
                                  className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                                  aria-label={`Xóa ${st.studentName}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ============================================================
          ROLE 2: STUDENT PORTAL (Strictly Gated by Mã lớp + Mã HS)
          ============================================================ */}
      {role === 'student' && (
        <div className="space-y-6">
          {!studentSession ? (
            <div className="max-w-xl mx-auto bg-white border border-[#CFE4F7] rounded-2xl p-7 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EBF4FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-6 h-6 text-[#1E6FD9]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0F294A]">
                    Đăng nhập Học sinh bằng mã cô giáo cấp
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Con cần nhập đúng <strong>Mã lớp</strong> và <strong>Mã Học sinh (HS-...)</strong> do cô giáo chủ nhiệm cấp để vào lớp xem bài tập và nộp bài.
                  </p>
                </div>
              </div>

              {/* Step 1: Google Auth Verification */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm">
                  <div className="font-bold text-slate-900">Bước 1: Xác thực tài khoản Google</div>
                  {user ? (
                    <div className="text-emerald-700 font-medium mt-0.5 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Đã xác thực ({user.email || user.displayName})
                    </div>
                  ) : (
                    <div className="text-slate-600 mt-0.5">
                      Đăng nhập Gmail của con hoặc ba mẹ để lưu bài nộp an toàn.
                    </div>
                  )}
                </div>
                {!user && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] rounded-xl shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập Google
                  </button>
                )}
              </div>

              {/* Step 2: Enter Class Code + Private HS Code */}
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div className="text-sm font-bold text-slate-900">
                  Bước 2: Nhập mã do giáo viên chủ nhiệm cấp
                </div>

                <div>
                  <label htmlFor="student-class-code" className="block text-sm font-bold text-slate-800 mb-1.5">
                    Mã lớp học
                  </label>
                  <input
                    id="student-class-code"
                    type="text"
                    value={studentClassCodeInput}
                    onChange={(e) => setStudentClassCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: SOC5367"
                    maxLength={12}
                    className="w-full px-4 py-2.5 text-[15px] font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="student-secret-code" className="block text-sm font-bold text-slate-800 mb-1.5">
                    Mã Học sinh riêng của con
                  </label>
                  <input
                    id="student-secret-code"
                    type="text"
                    value={studentSecretCodeInput}
                    onChange={(e) => setStudentSecretCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: HS-7K4M"
                    maxLength={14}
                    className="w-full px-4 py-2.5 text-[15px] font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                  />
                </div>

                {studentLoginError && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{studentLoginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingStudent || !user}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                >
                  {verifyingStudent ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Đang kiểm tra mã học sinh...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      Vào lớp học của con
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Logged-in Student Banner */}
              <div className="bg-[#EBF4FF] border border-[#BFDBFE] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-[#0F294A]">
                  <ShieldCheck className="w-5 h-5 text-[#1E6FD9] shrink-0" />
                  <span>
                    Xin chào <strong>{studentSession.studentName}</strong> · Lớp{' '}
                    <strong>{studentSession.classroomName}</strong>{' '}
                    <span className="font-mono text-xs text-slate-600">
                      ({studentSession.joinCode} · {studentSession.accessCode})
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStudentSession(null);
                    setStudentAssignments([]);
                    setStudentSecretCodeInput('');
                    setSubmissionNotice('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>

              {submissionNotice && (
                <div className="text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  {submissionNotice}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6">
                    <div className="flex items-center gap-3.5 pb-4 mb-5 border-b border-slate-100">
                      <img
                        src="/src/assets/images/mascot_socratix_owl_1798768933236.jpg"
                        alt="Cú Socratix"
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">
                          Bài tập cô giáo giao · {studentSession.classroomName}
                        </h3>
                        <p className="text-sm text-slate-600">
                          Chọn 1 bài để làm &amp; nộp trực tiếp hoặc nhờ Cú Socratix gợi mở nhé!
                        </p>
                      </div>
                    </div>

                    {studentAssignments.length === 0 ? (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2">
                        <p className="text-base font-bold text-slate-900">
                          Hiện chưa có phiếu bài tập mới nào từ cô giáo
                        </p>
                        <p className="text-sm text-slate-600">
                          Trong lúc chờ cô giao bài, con có thể vào <strong>Phòng lab 2D</strong> hoặc <strong>Gia sư AI</strong> để tự luyện tập nhé!
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {studentAssignments.map((asg) => (
                          <div key={asg.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50/40">
                            <div className="text-sm text-slate-500 mb-1">
                              {asg.strand} · {asg.questionCount} câu hỏi
                            </div>
                            <h4 className="text-lg font-bold text-slate-900">{asg.title}</h4>
                            <p className="text-[15px] text-slate-700 mt-2 leading-relaxed">
                              {asg.questionPrompts[0]}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 mt-4">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSubmissionAsg(asg);
                                  setStudentAnswers({});
                                  setSelfConfidence('vung');
                                }}
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer"
                              >
                                <Send className="w-4 h-4" />
                                Làm &amp; Nộp bài
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onPracticeAssignment(
                                    asg.topicId,
                                    asg.questionPrompts[0] || getTopicById(asg.topicId).sampleProblem
                                  )
                                }
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E6FD9] hover:bg-[#1657B5] rounded-xl transition-colors cursor-pointer"
                              >
                                Hỏi Gia sư AI
                                <ArrowRight className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenLabForTopic(asg.topicId)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
                              >
                                Mở Lab 2D
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-600" />
                      Huy hiệu của {studentSession.studentName}
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {THINKING_BADGES.map((b) => {
                      const unlocked = studentUnlockedBadges.some((name) =>
                        name.toLowerCase().includes(b.title.toLowerCase().slice(0, 8))
                      );
                      return (
                        <div
                          key={b.id}
                          className={`p-4 rounded-xl border ${
                            unlocked
                              ? 'bg-amber-50/50 border-amber-200'
                              : 'bg-slate-50/60 border-slate-200 opacity-75'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[15px] font-bold text-slate-900">{b.title}</span>
                            <span
                              className={`text-sm font-semibold ${
                                unlocked ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {unlocked ? 'Đã đạt' : 'Chưa mở'}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 mt-1 leading-relaxed">{b.criteria}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          ROLE 3: PARENT PORTAL (Strictly Gated by Mã lớp + Mã PH)
          ============================================================ */}
      {role === 'parent' && (
        <div className="space-y-6">
          {!parentSession ? (
            <div className="max-w-xl mx-auto bg-white border border-[#CFE4F7] rounded-2xl p-7 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <Lock className="w-6 h-6 text-emerald-700" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0F294A]">
                    Đăng nhập Phụ huynh xem báo cáo riêng của con
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Để bảo mật tuyệt đối kết quả học tập, mỗi phụ huynh chỉ xem được báo cáo của đúng con mình bằng <strong>Mã lớp</strong> và <strong>Mã Phụ huynh (PH-...)</strong> do giáo viên chủ nhiệm cấp.
                  </p>
                </div>
              </div>

              {/* Step 1: Google Auth Verification */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm">
                  <div className="font-bold text-slate-900">Bước 1: Xác thực tài khoản Google</div>
                  {user ? (
                    <div className="text-emerald-700 font-medium mt-0.5 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Đã xác thực ({user.email || user.displayName})
                    </div>
                  ) : (
                    <div className="text-slate-600 mt-0.5">
                      Đăng nhập Gmail của phụ huynh để mở tra cứu bảo mật.
                    </div>
                  )}
                </div>
                {!user && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-[#1E6FD9] hover:bg-[#1657B5] rounded-xl shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập Google
                  </button>
                )}
              </div>

              {/* Step 2: Enter Class Code + Private PH Code */}
              <form onSubmit={handleParentLogin} className="space-y-4">
                <div className="text-sm font-bold text-slate-900">
                  Bước 2: Nhập mã do giáo viên chủ nhiệm gửi
                </div>

                <div>
                  <label htmlFor="parent-class-code" className="block text-sm font-bold text-slate-800 mb-1.5">
                    Mã lớp học
                  </label>
                  <input
                    id="parent-class-code"
                    type="text"
                    value={parentClassCodeInput}
                    onChange={(e) => setParentClassCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: SOC5367"
                    maxLength={12}
                    className="w-full px-4 py-2.5 text-[15px] font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="parent-secret-code" className="block text-sm font-bold text-slate-800 mb-1.5">
                    Mã Phụ huynh riêng của con
                  </label>
                  <input
                    id="parent-secret-code"
                    type="text"
                    value={parentSecretCodeInput}
                    onChange={(e) => setParentSecretCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: PH-9R2W"
                    maxLength={14}
                    className="w-full px-4 py-2.5 text-[15px] font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                  />
                </div>

                {parentLoginError && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{parentLoginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifyingParent || !user}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                >
                  {verifyingParent ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Đang tra cứu báo cáo...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      Xem báo cáo của con
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Đang xem báo cáo bảo mật của <strong>{parentSession.studentName}</strong> ({parentSession.classroomName} · Mã {parentSession.accessCode})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setParentSession(null);
                    setParentSecretCodeInput('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="pb-4 border-b border-slate-100">
                    <div className="text-sm text-slate-500">
                      Báo cáo tuần này · {parentSession.classroomName}
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 mt-1">{parentSession.studentName}</h3>
                    <p className="text-[15px] text-slate-600 mt-1.5">
                      Đã hoàn thành{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {parentSession.sessionsThisWeek}
                      </strong>{' '}
                      bài nộp trên Socratix tuần này.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#1E6FD9]" />
                      Mức độ nắm vững kiến thức
                    </h4>
                    {HEATMAP_TOPICS.map((t) => {
                      const score = parentSession.masteryByTopic[t.id] || 0;
                      const state = scoreLabel(score);
                      return (
                        <div key={t.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-slate-800">{t.label}</span>
                            <span className="font-mono tabular-nums font-bold text-slate-800">
                              {score > 0 ? `${score}% · ${state.text}` : state.text}
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                score <= 0
                                  ? 'bg-slate-200'
                                  : score >= 85
                                    ? 'bg-emerald-600'
                                    : score >= 65
                                      ? 'bg-amber-500'
                                      : 'bg-red-500'
                              }`}
                              style={{ width: `${score}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                    <h4 className="text-base font-bold text-amber-800 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                      Nhận xét &amp; Điểm con cần ôn thêm
                    </h4>
                    <p className="text-[15px] text-slate-700 leading-relaxed">{parentSession.recentMistake}</p>
                    <div className="text-sm text-slate-600 pt-1">
                      Chủ đề ưu tiên:{' '}
                      <strong className="text-slate-900">
                        {getTopicById(parentSession.weakTopicId).shortTitle}
                      </strong>
                    </div>
                  </div>

                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-6 space-y-3">
                    <h4 className="text-base font-bold text-emerald-900 flex items-center gap-2">
                      <HeartHandshake className="w-5 h-5 text-emerald-700 shrink-0" />
                      Gợi ý đồng hành 5 phút tại nhà
                    </h4>
                    <p className="text-[15px] text-slate-700 leading-relaxed">{parentSession.parentTip}</p>
                    <button
                      type="button"
                      onClick={() => onOpenLabForTopic(parentSession.weakTopicId)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4 pt-1 cursor-pointer"
                    >
                      Cùng con mở Phòng lab thực hành →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Student Assignment Submission Modal */}
      {activeSubmissionAsg && studentSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitStudentWork}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="text-sm text-[#1E6FD9] font-semibold">
                  {studentSession.studentName} · {studentSession.classroomName}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{activeSubmissionAsg.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmissionAsg(null)}
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Đóng phiếu làm bài"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {activeSubmissionAsg.questionPrompts.map((prompt, idx) => (
                <div key={idx} className="space-y-2">
                  <label className="block text-[15px] font-bold text-slate-900 leading-relaxed">
                    Bài {idx + 1}: <span className="font-normal text-slate-700">{prompt}</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={studentAnswers[idx] || ''}
                    onChange={(e) =>
                      setStudentAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    placeholder="Viết phép tính và đáp số của con..."
                    className="w-full px-4 py-2.5 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#1E6FD9] focus:outline-none"
                  />
                </div>
              ))}

              <div className="pt-3 border-t border-slate-100">
                <div className="text-sm font-bold text-slate-900 mb-2.5">
                  Con thấy bài hôm nay thế nào?
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'vung', label: 'Rất chắc chắn' },
                      { id: 'hoi_nham', label: 'Hơi phân vân' },
                      { id: 'can_on', label: 'Cần ôn thêm' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelfConfidence(opt.id)}
                      className={`px-3 py-2.5 text-sm font-semibold rounded-xl border transition-colors cursor-pointer ${
                        selfConfidence === opt.id
                          ? 'bg-[#1E6FD9] text-white border-[#1E6FD9]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveSubmissionAsg(null)}
                className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submittingWork}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submittingWork ? 'Đang nộp...' : 'Nộp bài'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable PDF Worksheet Modal */}
      {printingPack && (
        <PrintableWorksheetModal pack={printingPack} onClose={() => setPrintingPack(null)} />
      )}
    </section>
  );
};
