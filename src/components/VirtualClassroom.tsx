import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  INITIAL_DEMO_STUDENTS,
  DemoStudentGap,
  THINKING_BADGES,
  TEXTBOOKS,
  TextbookId,
  getTopicById,
} from '../data/grade5Curriculum';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GeneratedMaterialPack } from './SocraticTutorStudio';
import { PrintableWorksheetModal } from './PrintableWorksheetModal';

export type ClassroomRole = 'teacher' | 'student' | 'parent';

export interface ClassroomRecord {
  id: string;
  teacherId: string;
  name: string;
  grade: number;
  textbook: TextbookId;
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
  { id: 'g5-sp-03', label: 'Thập phân' },
  { id: 'g5-sp-04', label: 'Tỉ số %' },
  { id: 'g5-hh-01', label: 'Tam giác' },
  { id: 'g5-hh-02', label: 'Hình thang' },
  { id: 'g5-hh-03', label: 'Hình tròn' },
  { id: 'g5-tk-01', label: 'Biểu đồ' },
];

const INITIAL_DEMO_CLASSROOMS: ClassroomRecord[] = [
  {
    id: 'demo-5a1',
    teacherId: 'demo-teacher',
    name: 'Lớp 5A1 · Toán Lớp 5',
    grade: 5,
    textbook: 'ket_noi',
    joinCode: 'SOC5A1',
    studentCount: 36,
  },
];

const INITIAL_DEMO_ASSIGNMENTS: ApprovedAssignment[] = [
  {
    id: 'demo-asg-1',
    classroomId: 'demo-5a1',
    topicId: 'g5-hh-01',
    title: 'Phiếu luyện tập: Diện tích Hình tam giác',
    strand: 'Hình học và đo lường',
    difficulty: 'thong_hieu',
    materialType: 'bai_tap',
    status: 'approved',
    questionCount: 3,
    questionPrompts: [
      'Một lá cờ hình tam giác có độ dài đáy 8 cm và chiều cao tương ứng 5 cm. Tính diện tích lá cờ đó.',
      'Một mảnh đất hình tam giác vuông có hai cạnh góc vuông dài 12 m và 7,5 m. Tính diện tích mảnh đất.',
      'Cho hình tam giác có diện tích 24 cm² và chiều cao 6 cm. Tính độ dài cạnh đáy tương ứng.',
    ],
    mathValidated: true,
  },
  {
    id: 'demo-asg-2',
    classroomId: 'demo-5a1',
    topicId: 'g5-hh-03',
    title: 'Ôn tập: Chu vi và Diện tích Hình tròn',
    strand: 'Hình học và đo lường',
    difficulty: 'nhan_biet',
    materialType: 'bai_tap',
    status: 'approved',
    questionCount: 2,
    questionPrompts: [
      'Một mặt bàn hình tròn có bán kính r = 3 cm trên bản vẽ tỉ lệ. Tính chu vi và diện tích mặt bàn đó.',
      'Bánh xe đạp có đường kính 0,6 m. Hỏi bánh xe lăn 10 vòng thì đi được quãng đường bao nhiêu mét?',
    ],
    mathValidated: true,
  },
];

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
  const [classrooms, setClassrooms] = useState<ClassroomRecord[]>(INITIAL_DEMO_CLASSROOMS);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(INITIAL_DEMO_CLASSROOMS[0].id);
  const [assignments, setAssignments] = useState<ApprovedAssignment[]>(INITIAL_DEMO_ASSIGNMENTS);
  const [students, setStudents] = useState<DemoStudentGap[]>(INITIAL_DEMO_STUDENTS);
  const [loadingCloud, setLoadingCloud] = useState(false);

  // Create classroom form
  const [newClassName, setNewClassName] = useState('');
  const [newTextbook, setNewTextbook] = useState<TextbookId>('ket_noi');
  const [creatingClass, setCreatingClass] = useState(false);
  const [classFeedback, setClassFeedback] = useState('');

  // Print modal
  const [printingPack, setPrintingPack] = useState<GeneratedMaterialPack | null>(null);

  // Student Join-by-Code & Submission
  const [joinCodeInput, setJoinCodeInput] = useState('SOC5A1');
  const [studentNameInput, setStudentNameInput] = useState('Nguyễn Minh Anh');
  const [joinedClass, setJoinedClass] = useState<ClassroomRecord | null>(INITIAL_DEMO_CLASSROOMS[0]);
  const [joinStatusMsg, setJoinStatusMsg] = useState('');
  const [joining, setJoining] = useState(false);

  const [activeSubmissionAsg, setActiveSubmissionAsg] = useState<ApprovedAssignment | null>(null);
  const [studentAnswers, setStudentAnswers] = useState<Record<number, string>>({});
  const [selfConfidence, setSelfConfidence] = useState<'vung' | 'hoi_nham' | 'can_on'>('vung');
  const [submittingWork, setSubmittingWork] = useState(false);
  const [submissionNotice, setSubmissionNotice] = useState('');

  // Parent View
  const [selectedChildId, setSelectedChildId] = useState<string>(INITIAL_DEMO_STUDENTS[0].id);
  const activeChild =
    students.find((s) => s.id === selectedChildId) || students[0];

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const loadTeacherData = async () => {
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

        if (!snap.empty) {
          const loadedClasses: ClassroomRecord[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              teacherId: String(data.teacherId),
              name: String(data.name),
              grade: Number(data.grade) || 5,
              textbook: (data.textbook as TextbookId) || 'ket_noi',
              joinCode: String(data.joinCode || 'SOC5A'),
              studentCount: Number(data.studentCount) || 32,
            };
          });
          setClassrooms(loadedClasses);
          setSelectedClassroomId(loadedClasses[0].id);
          setJoinedClass(loadedClasses[0]);
          setJoinCodeInput(loadedClasses[0].joinCode);

          const assignPath = `classrooms/${loadedClasses[0].id}/assignments`;
          try {
            const qAssign = query(
              collection(db, assignPath),
              where('teacherId', '==', user.uid),
              limit(30)
            );
            const assignSnap = await getDocs(qAssign);
            if (!cancelled && !assignSnap.empty) {
              const loadedAssign: ApprovedAssignment[] = assignSnap.docs.map((ad) => {
                const adata = ad.data();
                return {
                  id: ad.id,
                  classroomId: loadedClasses[0].id,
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
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, assignPath);
          }

          const progPath = `classrooms/${loadedClasses[0].id}/progress`;
          try {
            const qProg = query(
              collection(db, progPath),
              where('teacherId', '==', user.uid),
              limit(50)
            );
            const progSnap = await getDocs(qProg);
            if (!cancelled && !progSnap.empty) {
              setStudents((prev) => {
                const next = prev.map((s) => ({ ...s, masteryByTopic: { ...s.masteryByTopic } }));
                progSnap.docs.forEach((pd) => {
                  const p = pd.data();
                  const sName = String(p.studentName || 'Học sinh Lớp 5');
                  const tId = String(p.topicId || 'g5-hh-01');
                  const score = Number(p.masteryScore) || 75;
                  const mistake = String(p.commonMistake || '');
                  const idx = next.findIndex((st) => st.studentName.toLowerCase() === sName.toLowerCase());
                  if (idx >= 0) {
                    next[idx].masteryByTopic[tId] = score;
                    if (mistake) next[idx].recentMistake = mistake;
                    if (score < 70) next[idx].weakTopicId = tId;
                  } else {
                    next.unshift({
                      id: `cloud-${pd.id}`,
                      studentName: sName,
                      avatarInitials: sName.slice(0, 2).toUpperCase(),
                      masteryByTopic: { [tId]: score },
                      recentMistake: mistake || 'Đã hoàn thành nhiệm vụ trên Socratix.',
                      weakTopicId: tId,
                      badges: Array.isArray(p.badges) ? p.badges.map(String) : ['Kiên trì Socratic'],
                      sessionsThisWeek: 1,
                      parentTip: `Con vừa nộp bài chủ đề ${getTopicById(tId).shortTitle} đạt ${score}%. Phụ huynh có thể cùng con ôn nhanh 5 phút trên Socratix.`,
                    });
                  }
                });
                return next;
              });
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, progPath);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, classPath);
      } finally {
        if (!cancelled) setLoadingCloud(false);
      }
    };

    loadTeacherData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (trimmed.length < 2) return;
    setCreatingClass(true);
    setClassFeedback('');

    const codeSuffix = Math.floor(100 + Math.random() * 900);
    const joinCode = `SOC5${codeSuffix}`;
    const safeName = trimmed.slice(0, 78);

    if (user) {
      const path = 'classrooms';
      try {
        const docRef = await addDoc(collection(db, path), {
          teacherId: user.uid,
          name: safeName,
          grade: 5,
          textbook: newTextbook,
          joinCode,
          studentCount: 35,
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
            textbook: newTextbook,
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
          textbook: newTextbook,
          joinCode,
          studentCount: 35,
        };
        setClassrooms((prev) => [created, ...prev.filter((c) => !c.id.startsWith('demo-'))]);
        setSelectedClassroomId(created.id);
        setJoinedClass(created);
        setJoinCodeInput(joinCode);
        setNewClassName('');
        setClassFeedback(`Đã tạo lớp "${safeName}" (Mã lớp: ${joinCode}).`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      } finally {
        setCreatingClass(false);
      }
    } else {
      const localCreated: ClassroomRecord = {
        id: `local-${Date.now()}`,
        teacherId: 'demo-teacher',
        name: safeName,
        grade: 5,
        textbook: newTextbook,
        joinCode,
        studentCount: 35,
      };
      setClassrooms((prev) => [localCreated, ...prev]);
      setSelectedClassroomId(localCreated.id);
      setJoinedClass(localCreated);
      setJoinCodeInput(joinCode);
      setNewClassName('');
      setClassFeedback(`Đã tạo lớp "${safeName}" (Mã: ${joinCode}). Đăng nhập Google để lưu lâu dài.`);
      setCreatingClass(false);
    }
  };

  const handleApproveDraft = async (draft: GeneratedMaterialPack, index: number) => {
    const prompts = draft.questions.slice(0, 10).map((q) => q.prompt.slice(0, 320));
    const safeTitle = draft.title.slice(0, 138);
    const activeClass = classrooms.find((c) => c.id === selectedClassroomId) || classrooms[0];

    if (user && activeClass && !activeClass.id.startsWith('demo-') && !activeClass.id.startsWith('local-')) {
      const path = `classrooms/${activeClass.id}/assignments`;
      try {
        const docRef = await addDoc(collection(db, path), {
          classroomId: activeClass.id,
          teacherId: user.uid,
          topicId: draft.topicId.slice(0, 38),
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
          classroomId: activeClass.id,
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
        setAssignments((prev) => [approved, ...prev]);
        onClearDraft(index);
        setClassFeedback(`Đã duyệt và giao "${safeTitle}" cho ${activeClass.name}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    } else {
      const approved: ApprovedAssignment = {
        id: `local-asg-${Date.now()}`,
        classroomId: activeClass?.id || 'demo-5a1',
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
      setAssignments((prev) => [approved, ...prev]);
      onClearDraft(index);
      setClassFeedback(`Đã giao "${safeTitle}" cho lớp học.`);
    }
  };

  const handleJoinClassByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) return;
    setJoining(true);
    setJoinStatusMsg('');

    const localHit = classrooms.find((c) => c.joinCode.toUpperCase() === code);
    if (localHit) {
      setJoinedClass(localHit);
      setJoinStatusMsg(`Đã vào ${localHit.name} (${studentNameInput.trim() || 'Học sinh Lớp 5'}).`);
      setJoining(false);
      return;
    }

    if (user && /^[A-Z0-9]{4,12}$/.test(code)) {
      const codePath = `classCodes/${code}`;
      try {
        const snap = await getDoc(doc(db, 'classCodes', code));
        if (snap.exists()) {
          const data = snap.data();
          const found: ClassroomRecord = {
            id: String(data.classroomId),
            teacherId: String(data.teacherId),
            name: String(data.classroomName),
            grade: 5,
            textbook: (data.textbook as TextbookId) || 'ket_noi',
            joinCode: code,
            studentCount: 35,
          };
          setJoinedClass(found);
          setJoinStatusMsg(`Đã vào ${found.name} (Mã ${code}).`);
        } else {
          setJoinStatusMsg(`Không tìm thấy mã lớp "${code}". Hãy thử mã SOC5A1.`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, codePath);
      } finally {
        setJoining(false);
      }
    } else {
      setJoinStatusMsg(`Không tìm thấy mã lớp "${code}". Hãy thử mã SOC5A1.`);
      setJoining(false);
    }
  };

  const handleSubmitStudentWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubmissionAsg) return;
    setSubmittingWork(true);
    setSubmissionNotice('');

    const studentName = (studentNameInput.trim() || 'Nguyễn Minh Anh').slice(0, 78);
    const answeredCount = activeSubmissionAsg.questionPrompts.filter(
      (_, idx) => (studentAnswers[idx] || '').trim().length > 0
    ).length;
    const completionRatio =
      activeSubmissionAsg.questionPrompts.length > 0
        ? answeredCount / activeSubmissionAsg.questionPrompts.length
        : 1;

    const baseScore =
      selfConfidence === 'vung' ? 92 : selfConfidence === 'hoi_nham' ? 74 : 58;
    const finalScore = Math.max(35, Math.min(100, Math.round(baseScore * Math.max(0.5, completionRatio))));
    const topicNode = getTopicById(activeSubmissionAsg.topicId);
    const detectedMistake =
      finalScore >= 85
        ? `Hoàn thành tốt chủ đề ${topicNode.shortTitle} (${finalScore}%).`
        : topicNode.commonMistake;
    const earned = finalScore >= 85 ? 'Tự sửa lỗi xuất sắc' : 'Kiên trì Socratic';

    if (user && joinedClass && !joinedClass.id.startsWith('demo-') && !joinedClass.id.startsWith('local-')) {
      const progPath = `classrooms/${joinedClass.id}/progress`;
      try {
        await addDoc(collection(db, progPath), {
          classroomId: joinedClass.id,
          teacherId: joinedClass.teacherId,
          studentUid: user.uid,
          studentName,
          topicId: activeSubmissionAsg.topicId.slice(0, 38),
          masteryScore: finalScore,
          commonMistake: detectedMistake.slice(0, 235),
          status: finalScore >= 85 ? 'mastered' : 'in_progress',
          badges: [earned],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, progPath);
      }
    }

    setStudents((prev) => {
      const next = prev.map((s) => ({ ...s, masteryByTopic: { ...s.masteryByTopic } }));
      const existingIdx = next.findIndex(
        (s) => s.studentName.toLowerCase() === studentName.toLowerCase()
      );
      if (existingIdx >= 0) {
        next[existingIdx].masteryByTopic[activeSubmissionAsg.topicId] = finalScore;
        next[existingIdx].recentMistake = detectedMistake;
        next[existingIdx].sessionsThisWeek += 1;
        if (finalScore < 70) next[existingIdx].weakTopicId = activeSubmissionAsg.topicId;
        if (!next[existingIdx].badges.includes(earned)) {
          next[existingIdx].badges = [earned, ...next[existingIdx].badges];
        }
        next[existingIdx].parentTip =
          finalScore >= 85
            ? `Tin vui! Con hoàn thành phiếu "${activeSubmissionAsg.title}" đạt ${finalScore}%. Hãy khen ngợi con nhé.`
            : `Con làm phiếu "${activeSubmissionAsg.title}" (${finalScore}%) và cần ôn thêm: ${topicNode.commonMistake}`;
      } else {
        const newStudent: DemoStudentGap = {
          id: `stu-${Date.now()}`,
          studentName,
          avatarInitials: studentName.slice(0, 2).toUpperCase(),
          masteryByTopic: { [activeSubmissionAsg.topicId]: finalScore },
          recentMistake: detectedMistake,
          weakTopicId: activeSubmissionAsg.topicId,
          badges: [earned],
          sessionsThisWeek: 1,
          parentTip: `Con vừa nộp bài "${activeSubmissionAsg.title}" đạt ${finalScore}%. Phụ huynh có thể cùng con thực hành 5 phút trên Phòng lab 2D.`,
        };
        next.unshift(newStudent);
        setSelectedChildId(newStudent.id);
      }
      return next;
    });

    setSubmittingWork(false);
    setActiveSubmissionAsg(null);
    setStudentAnswers({});
    setSubmissionNotice(
      `Đã nộp bài cho ${studentName} (${finalScore}%)! Bản đồ nhiệt của Giáo viên và Báo cáo Phụ huynh đã cập nhật.`
    );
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
    if (score >= 85) return { text: 'Vững', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    if (score >= 65) return { text: 'Cần ôn', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    return { text: 'Hổng nền', cls: 'bg-red-50 text-red-800 border-red-200' };
  };

  const allStudentBadges = Array.from(new Set([...earnedBadges, ...students[0].badges]));

  return (
    <section className="max-w-7xl mx-auto px-6 py-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-semibold text-indigo-700 mb-1">
            Lớp học ảo · Khối 5
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            {role === 'teacher'
              ? 'Không gian Giáo viên'
              : role === 'student'
                ? 'Nhiệm vụ của con hôm nay'
                : 'Báo cáo học tập cho Phụ huynh'}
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
              className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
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

      {/* Firebase Sync Banner */}
      {!user && (
        <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-slate-700">
            <strong className="text-slate-900">Chế độ xem nhanh.</strong> Đăng nhập Google để lưu danh sách lớp và điểm số lên Firebase.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            Đăng nhập Google
          </button>
        </div>
      )}

      {classFeedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 mb-6 text-sm font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {classFeedback}
        </div>
      )}

      {/* ROLE 1: TEACHER WORKSPACE */}
      {role === 'teacher' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 4 cols: Classroom Management */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-sky-700" />
                  Lớp học Khối 5
                </h3>
                {loadingCloud && <Loader2 className="w-4 h-4 animate-spin text-sky-700" />}
              </div>

              <div className="space-y-2.5">
                {classrooms.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassroomId(cls.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      selectedClassroomId === cls.id
                        ? 'bg-sky-50/70 border-sky-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-[15px] font-bold text-slate-900">{cls.name}</div>
                    <div className="text-sm text-slate-600 mt-1 flex items-center gap-2 font-mono tabular-nums">
                      <span>Mã: {cls.joinCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cls.studentCount} HS</span>
                    </div>
                  </button>
                ))}
              </div>

              <form onSubmit={handleCreateClassroom} className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-sm font-bold text-slate-900">Tạo lớp mới</div>
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  maxLength={78}
                  placeholder="Ví dụ: Lớp 5B · TH Chu Văn An"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
                />
                <select
                  value={newTextbook}
                  onChange={(e) => setNewTextbook(e.target.value as TextbookId)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
                >
                  {TEXTBOOKS.map((tb) => (
                    <option key={tb.id} value={tb.id}>
                      SGK: {tb.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={creatingClass || newClassName.trim().length < 2}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {creatingClass ? 'Đang tạo...' : 'Tạo lớp Khối 5'}
                </button>
              </form>
            </div>

            {/* Right 8 cols: Quick Approval Queue & Active Assignments */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Phiếu bài tập &amp; Duyệt học liệu AI</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenGeneratorForTopic('g5-hh-02')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-xl transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  Tạo thêm bài AI
                </button>
              </div>

              {/* Pending AI Drafts */}
              {pendingDrafts.length > 0 && (
                <div className="space-y-3">
                  <div className="text-sm font-bold text-amber-800">
                    Chờ duyệt ({pendingDrafts.length})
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
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl"
                        >
                          <Printer className="w-4 h-4" />
                          In PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveDraft(draft, idx)}
                          className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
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
                <div className="text-sm font-bold text-slate-900">
                  Bài đã giao ({assignments.length})
                </div>
                {assignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm text-slate-500 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sky-700">{asg.strand}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{asg.questionCount} câu</span>
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1">{asg.title}</div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPrintForAssignment(asg)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900"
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
                        className="text-sm font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap"
                      >
                        Xem thử →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Knowledge Gap Heatmap */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Bản đồ lỗ hổng kiến thức Lớp 5
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Tự động cập nhật ngay khi học sinh nộp bài.
                </p>
              </div>
              <div className="text-sm text-slate-600 flex items-center gap-3">
                <span className="text-emerald-800 font-semibold">≥ 85%: Vững</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-800 font-semibold">65–84%: Cần ôn</span>
                <span aria-hidden="true">·</span>
                <span className="text-red-800 font-semibold">&lt; 65%: Hổng nền</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-600">
                    <th className="py-3 pr-4 font-semibold">Học sinh</th>
                    {HEATMAP_TOPICS.map((t) => (
                      <th key={t.id} className="py-3 px-2 font-semibold text-center">
                        {t.label}
                      </th>
                    ))}
                    <th className="py-3 pl-4 font-semibold">Cần hỗ trợ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 pr-4 font-bold text-slate-900 whitespace-nowrap">
                        {st.studentName}
                      </td>
                      {HEATMAP_TOPICS.map((t) => {
                        const score = st.masteryByTopic[t.id] ?? 75;
                        const state = scoreLabel(score);
                        return (
                          <td key={t.id} className="py-3 px-2 text-center">
                            <span
                              className={`inline-block px-3 py-1 rounded-lg border font-mono font-bold tabular-nums ${state.cls}`}
                            >
                              {score}%
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-3.5 pl-4 max-w-xs">
                        <p className="text-slate-700 leading-relaxed line-clamp-2">{st.recentMistake}</p>
                        <button
                          type="button"
                          onClick={() => onOpenGeneratorForTopic(st.weakTopicId)}
                          className="text-sky-700 hover:text-sky-900 font-semibold mt-1 inline-flex items-center gap-1"
                        >
                          Tạo phiếu ôn {getTopicById(st.weakTopicId).shortTitle}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ROLE 2: STUDENT WORKSPACE */}
      {role === 'student' && (
        <div className="space-y-6">
          {/* Student Join Class Bar */}
          <form
            onSubmit={handleJoinClassByCode}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row items-stretch md:items-end gap-4"
          >
            <div className="flex-1">
              <label htmlFor="student-name-input" className="block text-sm font-bold text-slate-800 mb-1.5">
                Họ tên của con
              </label>
              <input
                id="student-name-input"
                type="text"
                value={studentNameInput}
                onChange={(e) => setStudentNameInput(e.target.value)}
                maxLength={78}
                placeholder="Ví dụ: Nguyễn Minh Anh"
                className="w-full px-4 py-2.5 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="w-full md:w-52">
              <label htmlFor="join-code-input" className="block text-sm font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-sky-700" />
                Mã lớp
              </label>
              <input
                id="join-code-input"
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                maxLength={12}
                placeholder="SOC5A1"
                className="w-full px-4 py-2.5 text-[15px] font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={joining}
              className="px-6 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors whitespace-nowrap"
            >
              {joining ? 'Đang tìm...' : 'Vào lớp'}
            </button>
          </form>

          {joinStatusMsg && (
            <div className="text-sm font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-xl px-4 py-3">
              {joinStatusMsg}
            </div>
          )}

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
                      Bài tập lớp {joinedClass?.name || 'Lớp 5A1'}
                    </h3>
                    <p className="text-sm text-slate-600">
                      Chọn 1 bài để nộp trực tiếp hoặc nhờ Cú Socratix gợi mở nhé!
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {assignments.map((asg) => (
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
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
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
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors"
                        >
                          Hỏi Gia sư AI
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLabForTopic(asg.topicId)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors"
                        >
                          Mở Lab 2D
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-600" />
                  Huy hiệu của con
                </h3>
              </div>

              <div className="space-y-3">
                {THINKING_BADGES.map((b) => {
                  const unlocked = allStudentBadges.some(
                    (name) => name.toLowerCase().includes(b.title.toLowerCase().slice(0, 8))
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
        </div>
      )}

      {/* ROLE 3: PARENT WORKSPACE */}
      {role === 'parent' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-600 mr-1">Chọn học sinh:</span>
            {students.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedChildId(st.id)}
                className={`px-4 py-2 text-sm font-semibold rounded-xl border transition-colors ${
                  activeChild.id === st.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {st.studentName}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="pb-4 border-b border-slate-100">
                <div className="text-sm text-slate-500">Báo cáo tuần này · {joinedClass?.name || 'Lớp 5A1'}</div>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{activeChild.studentName}</h3>
                <p className="text-[15px] text-slate-600 mt-1.5">
                  Hoàn thành <strong className="font-mono tabular-nums text-slate-900">{activeChild.sessionsThisWeek}</strong> phiên tự học cùng Gia sư AI tuần này.
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-sky-700" />
                  Mức độ nắm vững kiến thức
                </h4>
                {HEATMAP_TOPICS.map((t) => {
                  const score = activeChild.masteryByTopic[t.id] ?? 75;
                  const state = scoreLabel(score);
                  return (
                    <div key={t.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-slate-800">{t.label}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-800">
                          {score}% · {state.text}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            score >= 85 ? 'bg-emerald-600' : score >= 65 ? 'bg-amber-500' : 'bg-red-500'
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
                  Điểm con cần ôn thêm
                </h4>
                <p className="text-[15px] text-slate-700 leading-relaxed">{activeChild.recentMistake}</p>
                <div className="text-sm text-slate-600 pt-1">
                  Chủ đề ưu tiên: <strong className="text-slate-900">{getTopicById(activeChild.weakTopicId).shortTitle}</strong>
                </div>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-6 space-y-3">
                <h4 className="text-base font-bold text-emerald-900 flex items-center gap-2">
                  <HeartHandshake className="w-5 h-5 text-emerald-700 shrink-0" />
                  Gợi ý đồng hành 5 phút tại nhà
                </h4>
                <p className="text-[15px] text-slate-700 leading-relaxed">{activeChild.parentTip}</p>
                <button
                  type="button"
                  onClick={() => onOpenLabForTopic(activeChild.weakTopicId)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4 pt-1"
                >
                  Cùng con mở Phòng lab thực hành →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Student Assignment Submission Modal */}
      {activeSubmissionAsg && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitStudentWork}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <div className="text-sm text-sky-700 font-semibold">
                  {studentNameInput.trim() || 'Nguyễn Minh Anh'} · {joinedClass?.name}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{activeSubmissionAsg.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmissionAsg(null)}
                className="p-2 text-slate-500 hover:text-slate-900"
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
                    className="w-full px-4 py-2.5 text-[15px] bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-sky-600 focus:outline-none"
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
                      className={`px-3 py-2.5 text-sm font-semibold rounded-xl border transition-colors ${
                        selfConfidence === opt.id
                          ? 'bg-sky-700 text-white border-sky-700'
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
                className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submittingWork}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl"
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
