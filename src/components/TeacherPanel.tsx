import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  FileUp,
  Sparkles,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  PlusCircle,
  Save,
  ShieldAlert,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, resolveUrl } from '../lib/api';
import { exportResultsToExcel, exportResultsToWord, formatDateTimeUz, formatDurationUz } from '../lib/exportUtils';
import { normalizeImportedQuestionOptions, normalizeOptionStrings } from '../lib/parseOptions';
import type {
  QuestionType,
  SchoolClass,
  SubjectItem,
  TeacherQuestionDraft,
  TeacherUser,
  TestRecord,
  TestResultRow,
  ViolationLogRow,
} from '../types';
import { ClassBarChart, GradeDistributionChart } from './Charts';
import { ConfirmModal } from './Modals';
import { ResultsAnalytics } from './ResultsAnalytics';
import { PeopleManager } from './PeopleManager';

type TeacherTab = 'dashboard' | 'create' | 'tests' | 'results' | 'statistics' | 'violations' | 'people' | 'profile';

  const emptyQuestion = (): TeacherQuestionDraft => ({
    questionType: 'single_choice',
    questionText: '',
    image: '',
    points: 1,
    correctTextAnswer: '',
    hasDualVariant: false,
    options: [
      { optionText: '', isCorrect: true, variantGroup: 1 },
      { optionText: '', isCorrect: false, variantGroup: 1 },
      { optionText: '', isCorrect: false, variantGroup: 2 },
      { optionText: '', isCorrect: false, variantGroup: 2 },
    ],
  });

export function TeacherPanel({
  user,
  onLogout,
  onProfileUpdate,
}: {
  user: TeacherUser;
  onLogout: () => void;
  onProfileUpdate: (patch: Partial<TeacherUser>) => void;
}) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Meta
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [schoolName, setSchoolName] = useState('SCHOOL TEST SYSTEM');
  const [teacherProfile, setTeacherProfile] = useState<TeacherUser>(user);

  // Dashboard
  const [dashLoading, setDashLoading] = useState(true);
  const [dashData, setDashData] = useState<{
    stats: {
      totalTests: number;
      activeTests: number;
      finishedTests: number;
      totalParticipants: number;
      totalSubmissions: number;
      avgPercentage: number;
      unreadViolations: number;
    };
    classStats: Array<{ class_name: string; submissions: number; avg_percentage: number }>;
    gradeDistribution: Array<{ grade: string; count: number }>;
    recentTests: TestRecord[];
  } | null>(null);

  // Tests
  const [tests, setTests] = useState<TestRecord[]>([]);
  const [testsLoading, setTestsLoading] = useState(false);
  const [deleteTestTarget, setDeleteTestTarget] = useState<TestRecord | null>(null);

  // Create / Edit Test Form
  const [editingTestId, setEditingTestId] = useState<number | null>(null);
  const [testTitle, setTestTitle] = useState('');
  const [testSubjectId, setTestSubjectId] = useState('');
  const [testClassId, setTestClassId] = useState('');
  const [testDesc, setTestDesc] = useState('');
  const [testDuration, setTestDuration] = useState(30);
  const [testMaxAttempts, setTestMaxAttempts] = useState(1);
  const [testStartsAt, setTestStartsAt] = useState('');
  const [testEndsAt, setTestEndsAt] = useState('');
  const [testStatus, setTestStatus] = useState<'draft' | 'scheduled' | 'active'>('draft');
  const [forAllClasses, setForAllClasses] = useState(false);
  const [questions, setQuestions] = useState<TeacherQuestionDraft[]>([emptyQuestion()]);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [wordFile, setWordFile] = useState<File | null>(null);
  const [wordImportLoading, setWordImportLoading] = useState(false);
  const [wordImportError, setWordImportError] = useState<string | null>(null);
  const [wordImportWarnings, setWordImportWarnings] = useState<string[]>([]);
  const wordInputRef = useRef<HTMLInputElement | null>(null);
  const [wordPreviewHtml, setWordPreviewHtml] = useState<string>('');
  const [wordPreviewText, setWordPreviewText] = useState<string>('');
  const [wordPreviewLoading, setWordPreviewLoading] = useState(false);
  const [wordPreviewError, setWordPreviewError] = useState<string | null>(null);
  const [wordPreviewOpen, setWordPreviewOpen] = useState(false);
  const [wordPreviewCopied, setWordPreviewCopied] = useState(false);

  // Results
  const [results, setResults] = useState<TestResultRow[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [filterClassId, setFilterClassId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterTestId, setFilterTestId] = useState('');
  const [resultsError, setResultsError] = useState<string | null>(null);

  // Natijani tahrirlash modali va yashirin ko‘p bosish hisoblagichi.
  const [editingResult, setEditingResult] = useState<TestResultRow | null>(null);
  const [editCorrectCount, setEditCorrectCount] = useState('0');
  const [editPercentage, setEditPercentage] = useState('0');
  const [editGrade, setEditGrade] = useState('');
  const [editResultLoading, setEditResultLoading] = useState(false);
  const [editResultError, setEditResultError] = useState<string | null>(null);
  const nameClickTracker = useRef<{ resultId: number | null; timestamps: number[] }>({
    resultId: null,
    timestamps: [],
  });
  const resultsRequestSequence = useRef(0);

  // Statistics
  const [statsData, setStatsData] = useState<{
    testStats: Array<{
      id: number;
      title: string;
      subject_name: string;
      class_name: string;
      submissions: number;
      avg_percentage: number;
      max_percentage: number | null;
      min_percentage: number | null;
      grade_5: number;
      grade_4: number;
      grade_3: number;
      grade_2: number;
    }>;
    questionAccuracy: Array<{
      id: number;
      question_text: string;
      test_title: string;
      total_answers: number;
      correct_answers: number;
    }>;
  } | null>(null);

  // Violations
  const [violations, setViolations] = useState<ViolationLogRow[]>([]);
  const [violationsLoading, setViolationsLoading] = useState(false);

  // Profile form
  const [profFirst, setProfFirst] = useState(user.firstName);
  const [profLast, setProfLast] = useState(user.lastName);
  const [profPhone, setProfPhone] = useState(user.phone || '');
  const [profBio, setProfBio] = useState(user.bio || '');
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [profStatus, setProfStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [studentLoginLockMinutes, setStudentLoginLockMinutes] = useState('25');

  const loadMeta = useCallback(async () => {
    try {
      const res = await apiRequest<{
        teacher: TeacherUser | null;
        classes: SchoolClass[];
        subjects: SubjectItem[];
        schoolName: string;
      }>('/api/teacher/meta');
      setClasses(res.classes);
      setSubjects(res.subjects);
      setSchoolName(res.schoolName);
      if (res.teacher) {
        setTeacherProfile({ ...res.teacher, role: 'teacher' });
        setProfFirst(res.teacher.firstName);
        setProfLast(res.teacher.lastName);
        setProfPhone(res.teacher.phone || '');
        setProfBio(res.teacher.bio || '');
      }
    } catch {
      // handled silently
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const data = await apiRequest<NonNullable<typeof dashData>>('/api/teacher/dashboard');
      setDashData(data);
    } finally {
      setDashLoading(false);
    }
  }, []);

  const loadTests = useCallback(async () => {
    setTestsLoading(true);
    try {
      const data = await apiRequest<{ tests: TestRecord[] }>('/api/teacher/tests');
      setTests(data.tests);
    } finally {
      setTestsLoading(false);
    }
  }, []);

  const loadResults = useCallback(async () => {
    const requestId = ++resultsRequestSequence.current;
    setResultsLoading(true);
    setResultsError(null);

    try {
      const params = new URLSearchParams();

      // Bo‘sh qiymat — "Barchasi". Barcha tanlangan filtrlar backendda AND bilan ishlaydi.
      if (filterClassId.trim()) params.set('classId', filterClassId.trim());
      if (filterSubjectId.trim()) params.set('subjectId', filterSubjectId.trim());
      if (filterTestId.trim()) params.set('testId', filterTestId.trim());

      const query = params.toString();
      const endpoint = `/api/teacher/results${query ? `?${query}` : ''}`;
      const data = await apiRequest<{ results?: TestResultRow[] }>(endpoint);

      // Tez ketma-ket filtr almashtirilganda eski so‘rov yangi natijani bosib ketmasin.
      if (requestId !== resultsRequestSequence.current) return;

      const rows = Array.isArray(data?.results) ? data.results : [];

      // Backend filtrlashiga qo‘shimcha himoya: ID lar string/number bo‘lishidan qat’i nazar solishtiriladi.
      const filteredRows = rows.filter((row) => {
        const classMatches =
          !filterClassId || Number(row.class_id) === Number(filterClassId);
        const subjectMatches =
          !filterSubjectId || Number(row.subject_id) === Number(filterSubjectId);
        const testMatches =
          !filterTestId || Number(row.test_id) === Number(filterTestId);

        return classMatches && subjectMatches && testMatches;
      });

      setResults(filteredRows);
    } catch (error: unknown) {
      if (requestId !== resultsRequestSequence.current) return;
      const message =
        error instanceof Error ? error.message : 'Natijalarni yuklashda xatolik yuz berdi.';
      setResultsError(message);
      setResults([]);
    } finally {
      if (requestId === resultsRequestSequence.current) {
        setResultsLoading(false);
      }
    }
  }, [filterClassId, filterSubjectId, filterTestId]);

  const handleStudentNameClick = (row: TestResultRow) => {
    const now = Date.now();
    const tracker = nameClickTracker.current;

    const timestamps =
      tracker.resultId === row.id
        ? tracker.timestamps.filter((timestamp) => now - timestamp <= 2000)
        : [];

    timestamps.push(now);
    nameClickTracker.current = { resultId: row.id, timestamps };

    if (timestamps.length >= 5) {
      nameClickTracker.current = { resultId: null, timestamps: [] };
      setEditingResult(row);
      setEditCorrectCount(String(row.correct_count));
      setEditPercentage(String(row.percentage));
      setEditGrade('');
      setEditResultError(null);
    }
  };

  const handleSaveResultEdit = async () => {
    if (!editingResult || editResultLoading) return;

    const correctCount = Number(editCorrectCount);
    const percentage = Number(editPercentage);

    if (
      !Number.isInteger(correctCount) ||
      correctCount < 0 ||
      correctCount > Number(editingResult.total_questions)
    ) {
      setEditResultError(
        `To‘g‘ri javoblar soni 0 dan ${editingResult.total_questions} gacha bo‘lishi kerak.`
      );
      return;
    }

    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      setEditResultError('Foiz 0 dan 100 gacha bo‘lishi kerak.');
      return;
    }

    if (editGrade && !['2', '3', '4', '5'].includes(editGrade)) {
      setEditResultError('Baho noto‘g‘ri tanlangan.');
      return;
    }

    setEditResultLoading(true);
    setEditResultError(null);

    try {
      await apiRequest(`/api/teacher/results/${editingResult.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          correct_count: correctCount,
          percentage,
          grade: editGrade || null,
        }),
      });

      setEditingResult(null);
      await loadResults();

      // Qo‘shimcha panellar yangilanishi natija saqlanishiga xalaqit bermasligi kerak.
      void loadStatistics().catch(() => undefined);
      void loadDashboard().catch(() => undefined);
    } catch (error: unknown) {
      setEditResultError(
        error instanceof Error ? error.message : 'Natijani saqlashda xatolik yuz berdi.'
      );
    } finally {
      setEditResultLoading(false);
    }
  };

  const loadStatistics = useCallback(async () => {
    const data = await apiRequest<NonNullable<typeof statsData>>('/api/teacher/statistics');
    setStatsData(data);
  }, []);

  const loadViolations = useCallback(async () => {
    setViolationsLoading(true);
    try {
      const data = await apiRequest<{ violations: ViolationLogRow[] }>('/api/teacher/violations');
      setViolations(data.violations);
    } finally {
      setViolationsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeta();
    loadDashboard();
    loadTests();
  }, [loadMeta, loadDashboard, loadTests]);

  // Set default class/subject when meta loads (fix: avoid always defaulting to 5A)
  useEffect(() => {
    if (classes.length === 0) return;
    setTestClassId((prev) => {
      if (prev) return prev;
      const preferredByName =
        teacherProfile.assignedClasses && teacherProfile.assignedClasses.length > 0
          ? classes.find((c) => teacherProfile.assignedClasses.includes(c.name))
          : null;
      if (preferredByName) return String(preferredByName.id);
      if (teacherProfile.preferredClassId) return String(teacherProfile.preferredClassId);
      return String(classes[0]?.id ?? '');
    });
    setTestSubjectId((prev) => {
      if (prev) return prev;
      if (teacherProfile.preferredSubjectId) return String(teacherProfile.preferredSubjectId);
      return String(subjects[0]?.id ?? '');
    });
  }, [classes, subjects, teacherProfile.preferredClassId, teacherProfile.preferredSubjectId, teacherProfile.assignedClasses]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      loadDashboard();
      loadTests();
      loadResults();
    }
    if (activeTab === 'tests') loadTests();
    if (activeTab === 'results') {
      loadTests();
      loadResults();
    }
    if (activeTab === 'statistics') loadStatistics();
    if (activeTab === 'violations') loadViolations();
    if (activeTab === 'profile') {
      apiRequest<{ studentLoginLockMinutes: number }>('/api/teacher/student-login-lock')
        .then((data) => setStudentLoginLockMinutes(String(data.studentLoginLockMinutes ?? 25)))
        .catch(() => undefined);
    }
  }, [activeTab, loadDashboard, loadTests, loadResults, loadStatistics, loadViolations]);

  useEffect(() => {
    return () => {
      // Komponent yopilganda tugallanmagan natija so‘rovlari eskirgan deb belgilanadi.
      resultsRequestSequence.current += 1;
    };
  }, []);

  const resetBuilder = () => {
    setEditingTestId(null);
    setTestTitle('');
    setTestSubjectId(
      user.preferredSubjectId
        ? String(user.preferredSubjectId)
        : subjects[0]
        ? String(subjects[0].id)
        : ''
    );
    // Muammo: avval har doim classes[0] (masalan 5A) tanlanar edi.
    // Endi o'qituvchiga biriktirilgan sinflardan birinchisini tanlaymiz.
    const preferredByName =
      user.assignedClasses && user.assignedClasses.length > 0
        ? classes.find((c) => user.assignedClasses.includes(c.name))
        : null;
    const fallbackClassId = preferredByName
      ? String(preferredByName.id)
      : user.preferredClassId
      ? String(user.preferredClassId)
      : '';
    setTestClassId(fallbackClassId);
    setTestDesc('');
    setTestDuration(30);
    setTestMaxAttempts(1);
    setTestStartsAt('');
    setTestEndsAt('');
    setTestStatus('draft');
    setForAllClasses(false);
    setQuestions([emptyQuestion()]);
    setSaveMessage(null);
  };

  const openEditTest = async (testId: number) => {
    setSaveMessage(null);
    try {
      const data = await apiRequest<{ test: TestRecord; questions: TeacherQuestionDraft[] }>(
        `/api/teacher/tests/${testId}`
      );
      setEditingTestId(data.test.id);
      setTestTitle(data.test.title);
      setTestSubjectId(String(data.test.subject_id));
      setTestClassId(String(data.test.class_id));
      setTestDesc(data.test.description || '');
      setTestDuration(data.test.duration_minutes);
      setTestMaxAttempts(data.test.max_attempts);
      setTestStartsAt(data.test.starts_at ? data.test.starts_at.slice(0, 16) : '');
      setTestEndsAt(data.test.ends_at ? data.test.ends_at.slice(0, 16) : '');
      setTestStatus(
        data.test.status === 'active' || data.test.status === 'scheduled' ? data.test.status : 'draft'
      );
      setForAllClasses(!!(data.test as any).for_all_classes || !data.test.class_id);
            setQuestions(
              data.questions.length > 0
                ? data.questions.map((q) => ({
                    ...q,
                    image: (q as TeacherQuestionDraft).image || '',
                    hasDualVariant: !!(q as TeacherQuestionDraft).hasDualVariant,
                    options:
                      q.options && q.options.length > 0
                        ? q.options.map((o: { optionText: string; isCorrect: boolean; variantGroup?: number }) => ({
                            optionText: o.optionText,
                            isCorrect: o.isCorrect,
                            variantGroup: o.variantGroup ?? 1,
                          }))
                        : [
                            { optionText: '', isCorrect: true, variantGroup: 1 },
                            { optionText: '', isCorrect: false, variantGroup: 2 },
                          ],
                  }))
                : [emptyQuestion()]
            );
      setActiveTab('create');
    } catch (err: any) {
      setSaveMessage({ type: 'err', text: err?.message || 'Testni yuklab bo‘lmadi.' });
    }
  };


  const normalizeDraftQuestionsFromImport = useCallback((drafts: TeacherQuestionDraft[]): TeacherQuestionDraft[] => {
    // Backend parser allaqachon savol/variant/to'g'ri javobni ajratib bergan.
    // Variant matnini qayta bo'lib buzmaymiz (masalan "10:30", "2.5" saqlanadi),
    // faqat boshidagi "A)" kabi belgilarni tozalaymiz va isCorrect ni saqlaymiz.
    return (drafts || []).map((q) => {
      const qt = q.questionType;
      if (qt !== 'single_choice' && qt !== 'multiple_choice') return { ...q, image: q.image || '' };
      const raw = q.options || [];
      const cleaned = raw
        .map((o) => {
          const txt = typeof o.optionText === 'string' ? o.optionText : String(o.optionText ?? '');
          const t = txt.replace(/^\s*\(?[A-Fa-f\u0410-\u0415\u0430-\u0435]\s*[\)\.]\s*/, '').trim();
          return { ...o, optionText: t, isCorrect: !!o.isCorrect };
        })
        .filter((o) => o.optionText.length > 0);
      if (cleaned.length === 0) return q;
      // agar hech qaysi variant to'g'ri belgilanmagan bo'lsa, frontendda taxmin qilmaymiz
      return { ...q, options: cleaned };
    });
  }, []);

  const loadWordPreview = useCallback(async (file: File) => {
    setWordPreviewLoading(true);
    setWordPreviewError(null);
    setWordPreviewHtml('');
    setWordPreviewText('');
    setWordPreviewOpen(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest<{ html?: string; text?: string; imageCount?: number }>(
        '/api/teacher/preview-word',
        { method: 'POST', body: formData }
      );
      setWordPreviewHtml(res.html || '');
      setWordPreviewText(res.text || '');
      if (!res.html && !res.text) setWordPreviewError('Hujjatdan matn topilmadi.');
    } catch (e: any) {
      setWordPreviewError(e?.message || 'Word faylni ko`rsatib bo`lmadi.');
    } finally {
      setWordPreviewLoading(false);
    }
  }, []);

  const handleWordImport = async (isRetry = false) => {
    if (!wordFile || wordImportLoading) return;
    setWordImportLoading(true);
    setWordImportError(null);
    if (!isRetry) setWordImportWarnings([]);
    try {
      const formData = new FormData();
      formData.append('file', wordFile);
      const started = await apiRequest<{
        jobId?: string;
        status?: string;
        statusUrl?: string;
        title?: string;
        questions: TeacherQuestionDraft[];
        warnings: string[];
        count: number;
      }>('/api/teacher/import-word', { method: 'POST', body: formData });

      let result = started;
      if (started.jobId) {
        const rawStatus = started.statusUrl || `/api/teacher/import-word/${started.jobId}`;
        const statusPath = rawStatus.startsWith('/api/') ? rawStatus : `/api/teacher/import-word/${started.jobId}`;
        for (let attempt = 0; attempt < 90; attempt++) {
          const job = await apiRequest<{
            status: 'processing' | 'ready' | 'error';
            title?: string;
            questions: TeacherQuestionDraft[];
            warnings: string[];
            count: number;
            error?: string | null;
          }>(statusPath);
          if (job.status === 'error') throw new Error(job.error || 'Word faylni tahlil qilishda xatolik yuz berdi.');
          if (job.status === 'ready') {
            result = {
              title: job.title || '',
              questions: job.questions || [],
              warnings: job.warnings || [],
              count: job.count ?? (job.questions || []).length,
            };
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
        throw new Error('Word fayl tahlili vaqti tugadi. Qayta urinib ko`ring.');
      }

      const normalized = normalizeDraftQuestionsFromImport(result.questions || []);
      const bad = normalized.filter(
        (q) =>
          (q.questionType === 'single_choice' || q.questionType === 'multiple_choice') &&
          (!q.options || q.options.length < 2)
      );
      if (bad.length > 0 && !isRetry) {
        setWordImportWarnings((w) => [...w, "Ba'zi savollarda variantlar ajralmadi, avtomatik qayta urinilmoqda (1 marta)..."]);
        await handleWordImport(true);
        return;
      }
      if (bad.length > 0 && isRetry) {
        setQuestions(normalized);
        setWordImportWarnings([
          ...(result.warnings || []),
          'Ayrim savollarda variantlar hali ham bitta ko‘rinishda. Ularni qo‘lda alohida variantlarga ajrating yoki faylni qayta yuklang.',
        ]);
        setSaveMessage({ type: 'err', text: 'Ba’zi savollarni tekshiring: variantlar to‘liq ajratilmagan.' });
        return;
      }

      setQuestions(normalized);
      if (!testTitle.trim() && result.title) setTestTitle(result.title);
      setWordImportWarnings(result.warnings || []);
      setSaveMessage({
        type: 'ok',
        text: `${normalized.length} ta savol ajratildi. Endi savollarni tekshirib, kerak bo‘lsa tahrirlang.`,
      });
    } catch (error: unknown) {
      setWordImportError(error instanceof Error ? error.message : 'Word faylni tahlil qilishda xatolik yuz berdi.');
    } finally {
      setWordImportLoading(false);
    }
  };
  const handleSaveTest = async (targetStatus: 'draft' | 'scheduled' | 'active') => {
    setSaveMessage(null);
    setSaveLoading(true);
    try {
      const payload = {
        title: testTitle.trim(),
        subjectId: Number(testSubjectId),
        classId: forAllClasses ? 'all' : Number(testClassId),
        forAllClasses,
        description: testDesc.trim(),
        durationMinutes: Number(testDuration),
        maxAttempts: Number(testMaxAttempts),
        startsAt: testStartsAt ? new Date(testStartsAt).toISOString() : null,
        endsAt: testEndsAt ? new Date(testEndsAt).toISOString() : null,
        status: targetStatus,
        questions,
      };

      if (editingTestId) {
        await apiRequest(`/api/teacher/tests/${editingTestId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSaveMessage({ type: 'ok', text: 'Test muvaffaqiyatli yangilandi.' });
      } else {
        await apiRequest('/api/teacher/tests', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSaveMessage({
          type: 'ok',
          text:
            targetStatus === 'active'
              ? 'Test yaratildi va o‘quvchilar uchun faollashtirildi!'
              : 'Test muvaffaqiyatli saqlandi!',
        });
        resetBuilder();
      }
      loadTests();
      loadDashboard();
    } catch (err: any) {
      setSaveMessage({ type: 'err', text: err?.message || 'Saqlashda xatolik yuz berdi.' });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleTestStatusToggle = async (t: TestRecord, nextStatus: 'active' | 'draft' | 'archived') => {
    await apiRequest(`/api/teacher/tests/${t.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadTests();
    loadDashboard();
  };

  const handleConfirmDeleteTest = async () => {
    if (!deleteTestTarget) return;
    await apiRequest(`/api/teacher/tests/${deleteTestTarget.id}`, { method: 'DELETE' });
    setDeleteTestTarget(null);
    loadTests();
    loadDashboard();
  };

  const handleReviewViolation = async (id: number) => {
    await apiRequest(`/api/teacher/violations/${id}/review`, { method: 'PATCH' });
    setViolations((prev) => prev.map((v) => (v.id === id ? { ...v, reviewed_by_teacher: 1 } : v)));
    loadDashboard();
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfStatus(null);
    try {
      const res = await apiRequest<{ success: boolean; fullName: string }>('/api/teacher/profile', {
        method: 'PUT',
        body: JSON.stringify({
          firstName: profFirst.trim(),
          lastName: profLast.trim(),
          phone: profPhone.trim(),
          bio: profBio.trim(),
          currentPassword: curPass,
          newPassword: newPass,
        }),
      });
      setCurPass('');
      setNewPass('');
      onProfileUpdate({
        firstName: profFirst.trim(),
        lastName: profLast.trim(),
        fullName: res.fullName,
        phone: profPhone.trim(),
        bio: profBio.trim(),
      });
      const minutes = Number(studentLoginLockMinutes);
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
        setProfStatus({ type: 'err', text: 'Login yopish vaqti 0 dan 1440 daqiqagacha bo‘lishi kerak.' });
        return;
      }
      await apiRequest('/api/teacher/student-login-lock', {
        method: 'PUT',
        body: JSON.stringify({ studentLoginLockMinutes: minutes }),
      });
      setProfStatus({ type: 'ok', text: `Profil saqlandi. O‘quvchi login yopish: ${minutes} daqiqa.` });
    } catch (err: any) {
      setProfStatus({ type: 'err', text: err?.message || 'Saqlashda xatolik.' });
    }
  };

  const gradeCounts = useMemo(() => {
    const counts = { '5': 0, '4': 0, '3': 0, '2': 0 };
    if (dashData?.gradeDistribution) {
      for (const row of dashData.gradeDistribution) {
        if (row.grade === '5' || row.grade === '4' || row.grade === '3' || row.grade === '2') {
          counts[row.grade] = row.count;
        }
      }
    }
    return counts;
  }, [dashData]);

  const navItems: Array<{ id: TeacherTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'create', label: 'Test yaratish', icon: PlusCircle },
    { id: 'tests', label: 'Mening testlarim', icon: ClipboardList },
    { id: 'results', label: 'O‘quvchilar natijalari', icon: BookOpen },
    { id: 'statistics', label: 'Test statistikasi', icon: BarChart3 },
    {
      id: 'violations',
      label: 'Ogohlantirishlar',
      icon: ShieldAlert,
      badge: dashData?.stats.unreadViolations || 0,
    },
    { id: 'people', label: 'Profillarni boshqarish', icon: Users },
    { id: 'profile', label: 'Profil sozlamalari', icon: User },
  ];

  const wordExportMeta = useMemo(() => {
    const selectedTest = tests.find((t) => String(t.id) === filterTestId);
    const selectedClass = classes.find((c) => String(c.id) === filterClassId);
    const selectedSubj = subjects.find((s) => String(s.id) === filterSubjectId);
    return {
      schoolName,
      subjectName: selectedSubj?.name || selectedTest?.subject_name || teacherProfile.subjectNames.join(', ') || 'Barcha fanlar',
      teacherName: teacherProfile.fullName,
      className: selectedClass?.name || selectedTest?.class_name || 'Barcha sinflar',
      testTitle: selectedTest?.title || 'Umumiy test natijalari',
    };
  }, [tests, classes, subjects, filterTestId, filterClassId, filterSubjectId, schoolName, teacherProfile]);

  const statusText = (s: TestRecord['status']) => {
    switch (s) {
      case 'active':
        return 'Faol';
      case 'scheduled':
        return 'Rejalashtirilgan';
      case 'draft':
        return 'Qoralama';
      case 'blocked':
        return 'Bloklangan';
      case 'archived':
        return 'Arxivlangan';
    }
  };

  return (
    <div className="min-h-[calc(100vh-65px)] flex flex-col lg:flex-row">
      {/* Desktop Frosted Glass Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white/72 backdrop-blur-2xl border-r border-white/90 p-4 justify-between shadow-[12px_0_45px_-35px_rgba(24,45,100,.35)]">
        <div className="space-y-6">
          <div className="px-3 py-2.5 border-b border-slate-200/60">
            <p className="text-sm font-bold text-slate-900 truncate">{teacherProfile.fullName}</p>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {teacherProfile.subjectNames.length > 0
                ? teacherProfile.subjectNames.join(', ')
                : 'O‘qituvchi paneli'}
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'create' && activeTab !== 'create' && !editingTestId) {
                      resetBuilder();
                    }
                    setActiveTab(item.id);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2.5 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Chiqish</span>
        </button>
      </aside>

      {/* Mobile Top Nav Bar */}
      <div className="lg:hidden bg-white/85 backdrop-blur-xl border-b border-white/90 px-4 py-3 flex items-center justify-between shadow-sm">
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 flex items-center gap-2"
        >
          <Menu className="w-4 h-4" />
          <span>{navItems.find((i) => i.id === activeTab)?.label}</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="text-xs font-medium text-slate-600 hover:text-rose-700 flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" />
          <span>Chiqish</span>
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white/85 backdrop-blur-xl border-b border-white/90 px-4 py-3 grid grid-cols-2 gap-2 shadow-sm">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  activeTab === item.id ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* ===================================== */}
          {/* TAB 1: DASHBOARD */}
          {/* ===================================== */}
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">O‘qituvchi boshqaruv paneli</h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Testlaringiz va o‘quvchilar faolligi bo‘yicha umumiy ko‘rsatkichlar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetBuilder();
                    setActiveTab('create');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] hover:brightness-110 text-white text-sm font-bold flex items-center gap-2 shadow-[0_10px_22px_-12px_rgba(39,80,180,.6)] transition-all whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Yangi test yaratish</span>
                </button>
              </div>

              {dashLoading || !dashData ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="glass-surface rounded-2xl p-5 h-28 animate-pulse" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Jami testlar', value: dashData.stats.totalTests, sub: 'Yaratilgan barcha testlar', icon: ClipboardList },
                      { label: 'Jami qatnashgan o‘quvchilar', value: dashData.stats.totalParticipants, sub: `${dashData.stats.totalSubmissions} ta topshirish`, icon: User },
                      { label: 'Faol testlar', value: dashData.stats.activeTests, sub: 'Hozirda ochiq testlar', icon: BookOpen },
                      { label: 'Yakunlangan testlar', value: dashData.stats.finishedTests, sub: `O‘rtacha ball: ${dashData.stats.avgPercentage}%`, icon: BarChart3 },
                    ].map((kpi, idx) => {
                      const Icon = kpi.icon;
                      return (
                        <motion.div
                          key={kpi.label}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          whileHover={{ y: -3 }}
                          className="glass-surface-strong rounded-2xl p-5 transition-shadow hover:shadow-xl"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                            <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-white flex items-center justify-center text-sky-700 shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                          </div>
                          <p className="text-3xl font-bold text-slate-900 mt-2 font-display tabular-nums">
                            {kpi.value}
                          </p>
                          <p className="text-xs text-slate-400 mt-1 tabular-nums">{kpi.sub}</p>
                        </motion.div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="glass-surface-strong rounded-[1.65rem] p-6 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                      <h3 className="text-base font-semibold text-slate-900 mb-1">
                        Sinflar bo‘yicha o‘rtacha ko‘rsatkich
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">Har bir sinfning o‘rtacha foiz natijasi</p>
                      <ClassBarChart
                        data={dashData.classStats.map((c) => ({
                          label: c.class_name,
                          value: c.avg_percentage || 0,
                          sublabel: `${c.submissions} ta`,
                        }))}
                      />
                    </div>

                    <div className="glass-surface-strong rounded-[1.65rem] p-6 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                      <h3 className="text-base font-semibold text-slate-900 mb-1">Baholar taqsimoti</h3>
                      <p className="text-xs text-slate-500 mb-4">Topshirilgan testlar bo‘yicha baholar</p>
                      <GradeDistributionChart grades={gradeCounts} />
                    </div>
                  </div>

                  <ResultsAnalytics results={results} classes={classes} />
                </>
              )}
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 2: CREATE / EDIT TEST */}
          {/* ===================================== */}
          {activeTab === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    {editingTestId ? 'Testni tahrirlash' : 'Yangi test yaratish'}
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Test sozlamalari va savollarini kiriting
                  </p>
                </div>
                {editingTestId && (
                  <button
                    type="button"
                    onClick={resetBuilder}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Yangi testga o‘tish
                  </button>
                )}
              </div>

              {saveMessage && (
                <div
                  className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
                    saveMessage.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {saveMessage.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{saveMessage.text}</span>
                </div>
              )}


                            {/* AI Word import */}
              {!editingTestId && (
                <section className="relative overflow-hidden rounded-[1.65rem] border border-indigo-200/70 bg-gradient-to-br from-[#101d43] via-[#1c3472] to-[#315fc0] p-5 sm:p-6 text-white shadow-[0_24px_60px_-32px_rgba(30,64,175,.65)]">
                  <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full border border-white/10" />
                  <div className="pointer-events-none absolute -right-5 -top-8 h-32 w-32 rounded-full border border-white/10" />
                  <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-2xl">
                      <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-100">
                        <Sparkles className="h-3.5 w-3.5" />
                        Word dan test
                      </span>
                      <h3 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">Word faylni tanlang: chapda ko?ring, o?ngga joylashtiring</h3>
                      <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100/90">
                        Faylni tanlaganingizda mazmuni <span className="font-semibold text-white">chap tomonda</span> formatlangan ko'rinishda chiqadi ? matnni nusxalab <span className="font-semibold text-white">o'ng tomondagi</span> savol maydonlariga joylashtiring. Yoki <span className="font-semibold text-amber-200">KHUNCHA AI</span> bilan avtomatik savollarga ajrating.</p>
                    </div>
                    <div className="grid w-full gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-stretch lg:min-w-[520px]">
                    <div className="flex min-w-0 flex-col gap-2">
                      <input
                        ref={wordInputRef}
                        type="file"
                        accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="hidden"
                                                onChange={(event) => {
                          const file = event.target.files?.[0] || null;
                          setWordFile(file);
                          setWordImportError(null);
                          setWordImportWarnings([]);
                          setWordPreviewHtml('');
                          setWordPreviewText('');
                          setWordPreviewError(null);
                          if (file) loadWordPreview(file);
                        }}
                      />
                      {wordFile ? (
                        <div className="flex min-h-[4.5rem] items-center gap-3 rounded-xl border border-white/30 bg-white/15 px-4 py-3 shadow-inner backdrop-blur-sm">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-300/90 text-slate-900">
                            <FileText className="h-5 w-5" aria-hidden />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-100/80">Tanlangan fayl (chapda ko‘rinadi)</p>
                            <p className="truncate text-sm font-semibold text-white" title={wordFile.name}>
                              {wordFile.name}
                            </p>
                            <p className="text-[11px] text-blue-100/70">
                              {(wordFile.size / 1024).toFixed(1)} KB
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setWordFile(null);
                              setWordImportError(null);
                              setWordImportWarnings([]);
                              setWordPreviewHtml('');
                              setWordPreviewText('');
                              setWordPreviewError(null);
                              setWordPreviewOpen(false);
                              if (wordInputRef.current) wordInputRef.current.value = '';
                            }}
                            className="shrink-0 rounded-lg p-2 text-blue-100/90 transition hover:bg-white/15 hover:text-white"
                            aria-label="Faylni olib tashlash"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => wordInputRef.current?.click()}
                          className="flex min-h-[4.5rem] items-center justify-center gap-2 rounded-xl border border-dashed border-white/40 bg-white/5 px-4 py-3 text-sm font-semibold text-blue-50 transition hover:border-white/60 hover:bg-white/10"
                        >
                          <FileUp className="h-5 w-5 shrink-0" />
                          Word faylni tanlash (.doc / .docx)
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!wordFile || wordImportLoading}
                      onClick={async () => {
                        if (!wordFile || wordImportLoading) return;
                        // .doc va .docx ni backend parser (AI siz, tez) orqali o'qiymiz: bold/to'g'ri javob/rasm/needs_review aniqlanadi
                        await handleWordImport(false);
                      }}
                      className="flex min-h-[4.5rem] items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-extrabold text-slate-900 shadow-lg transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50 lg:min-w-[200px]"
                    >
                      {wordImportLoading ? (
                        <><span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900/30 border-t-slate-900" /> O‘qilmoqda...</>
                      ) : (
                        <><Sparkles className="h-4 w-4" /> KHUNCHA AI</>
                      )}
                    </button>
                  </div>
                  </div>
                  {wordFile && !wordPreviewOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (wordPreviewHtml || wordPreviewText) setWordPreviewOpen(true);
                        else loadWordPreview(wordFile);
                      }}
                      className="relative mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50 hover:bg-white/20"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Hujjatni chapda ko?rsatish
                    </button>
                  ) : null}
                  <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-blue-100/75">
                    <span>.doc / .docx</span><span>•</span><span>15 MB gacha</span><span>•</span><span>Eski .doc bo‘lsa .docx qilib saqlang</span><span>•</span><span>Avval tekshiring, keyin saqlang</span>
                  </div>
                  {wordImportError && (
                    <p className="relative mt-3 rounded-xl border border-rose-300/30 bg-rose-400/15 px-3 py-2 text-xs text-rose-100">{wordImportError}</p>
                  )}
                  {wordImportWarnings.length > 0 && (
                    <div className="relative mt-3 rounded-xl border border-amber-200/25 bg-amber-300/10 p-3 text-xs text-amber-100">
                      <p className="mb-1 font-bold">Tekshirish kerak:</p>
                      <ul className="list-disc space-y-1 pl-4">{wordImportWarnings.map((warning, idx) => <li key={idx}>{warning}</li>)}</ul>
                    </div>
                  )}
                </section>
              )}

{/* Word split-view + test builder */}
              <div className={wordPreviewOpen ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-start' : ''}>
                {wordPreviewOpen ? (
                  <section className="glass-surface-strong rounded-[1.65rem] border border-slate-200/90 overflow-hidden lg:sticky lg:top-4 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/70 bg-white/80">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">Word hujjati (chap)</p>
                        <p className="text-[11px] text-slate-500 truncate">{wordFile?.name || 'Fayl tanlanmagan'}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!wordPreviewText && !wordPreviewHtml}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(wordPreviewText);
                              setWordPreviewCopied(true);
                              setTimeout(() => setWordPreviewCopied(false), 1800);
                            } catch {
                              /* ignore */
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-semibold disabled:opacity-50"
                        >
                          {wordPreviewCopied ? 'Nusxalandi' : 'Hammasini nusxalash'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setWordPreviewOpen(false)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          aria-label="Hujjatni yashirish"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div
                      className="max-h-[75vh] overflow-y-auto px-5 py-4 text-sm text-slate-800 leading-relaxed word-preview select-text [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:px-2 [&_td]:py-1 [&_p]:mb-2 [&_strong]:font-bold [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_img]:my-2"
                      dangerouslySetInnerHTML={{ __html: wordPreviewHtml }}
                    />
                    {wordPreviewLoading ? (
                      <p className="px-5 py-4 text-xs text-slate-500">Hujjat yuklanmoqda...</p>
                    ) : null}
                    {wordPreviewError ? (
                      <p className="px-5 py-3 text-xs text-rose-700 bg-rose-50 border-t border-rose-200">{wordPreviewError}</p>
                    ) : null}
                    <p className="px-5 py-2.5 text-[11px] text-slate-500 border-t border-slate-200/70 bg-white/60">
                      Matnni tanlab nusxalang (Ctrl+C) va o?ng tomondagi savol maydonlariga joylashtiring (Ctrl+V).
                    </p>
                  </section>
                ) : null}
                <div className="space-y-6 min-w-0">
              {/* Test Metadata Card */}
              <div className="glass-surface-strong rounded-[1.65rem] p-6 space-y-5 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                <h3 className="text-base font-semibold text-slate-900">Asosiy ma’lumotlar</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Test nomi</label>
                    <input
                      type="text"
                      value={testTitle}
                      onChange={(e) => setTestTitle(e.target.value)}
                      placeholder="Masalan: Kvadrat tenglamalar bo‘yicha nazorat ishi"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Fan</label>
                    <select
                      value={testSubjectId}
                      onChange={(e) => setTestSubjectId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    >
                      <option value="">Fanni tanlang</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Sinf</label>
                    <button
                      type="button"
                      onClick={() => setForAllClasses((v) => !v)}
                      className={`w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border flex items-center justify-center gap-2 transition-all ${
                        forAllClasses
                          ? 'bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] text-white border-transparent shadow-[0_10px_22px_-12px_rgba(40,83,190,.7)]'
                          : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>{forAllClasses ? '? Barcha sinflar uchun (faol)' : 'Barcha sinflar uchun'}</span>
                    </button>
                    <select
                      value={testClassId}
                      onChange={(e) => { setTestClassId(e.target.value); setForAllClasses(false); }}
                      disabled={forAllClasses}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white disabled:opacity-50"
                    >
                      <option value="">{forAllClasses ? 'Barcha sinflar' : 'Sinfni tanlang'}</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500">
                      {forAllClasses ? 'Bu test barcha sinflarning o?quvchilariga ko?rinadi.' : 'Bitta sinfni tanlang yoki yuqoridagi tugma bilan barcha sinflarga oching.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Davomiyligi (daqiqalarda)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={testDuration}
                      onChange={(e) => setTestDuration(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Ruxsat etilgan urinishlar soni
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={testMaxAttempts}
                      onChange={(e) => setTestMaxAttempts(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Boshlanish vaqti (ixtiyoriy)
                    </label>
                    <input
                      type="datetime-local"
                      value={testStartsAt}
                      onChange={(e) => setTestStartsAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Tugash vaqti (ixtiyoriy)
                    </label>
                    <input
                      type="datetime-local"
                      value={testEndsAt}
                      onChange={(e) => setTestEndsAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Test holati</label>
                    <select
                      value={testStatus}
                      onChange={(e) => setTestStatus(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    >
                      <option value="draft">Qoralama</option>
                      <option value="scheduled">Rejalashtirilgan</option>
                      <option value="active">Faol</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Test haqida qisqacha ma’lumot
                    </label>
                    <textarea
                      rows={2}
                      value={testDesc}
                      onChange={(e) => setTestDesc(e.target.value)}
                      placeholder="O‘quvchilar uchun qisqacha ko‘rsatma..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Questions Builder */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-slate-900">
                    Savollar ({questions.length} ta)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                    className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Savol qo‘shish</span>
                  </button>
                </div>

                {questions.map((q, qIdx) => (
                  <div key={qIdx} className={`glass-surface-strong rounded-3xl p-6 space-y-4 ${q.needsReview ? 'border border-amber-300 ring-1 ring-amber-200' : ''}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 tabular-nums">{qIdx + 1}-savol</span>
                        {q.needsReview ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800" title={(q.reviewReasons || []).join('; ')}>
                            Tekshiruv kerak
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <select
                          value={q.questionType}
                          onChange={(e) => {
                            const nextType = e.target.value as QuestionType;
                            setQuestions((prev) =>
                              prev.map((item, idx) =>
                                idx === qIdx
                                  ? {
                                      ...item,
                                      questionType: nextType,
                                      correctTextAnswer: nextType === 'true_false' ? 'ha' : item.correctTextAnswer,
                                    }
                                  : item
                              )
                            );
                          }}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
                        >
                          <option value="single_choice">Bitta to‘g‘ri javob</option>
                          <option value="multiple_choice">Bir nechta to‘g‘ri javob</option>
                          <option value="true_false">Ha yoki yo‘q</option>
                          <option value="text">Matnli javob</option>
                        </select>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-500">Ball:</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={q.points}
                            onChange={(e) => {
                              const pts = Math.max(1, Number(e.target.value) || 1);
                              setQuestions((prev) =>
                                prev.map((item, idx) => (idx === qIdx ? { ...item, points: pts } : item))
                              );
                            }}
                            className="w-16 px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                          />
                        </div>

                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                            aria-label="Savolni o‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={q.questionText}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, idx) => (idx === qIdx ? { ...item, questionText: e.target.value } : item))
                        )
                      }
                      placeholder="Savol matnini kiriting..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />

                    {q.needsReview && (q.reviewReasons?.length || 0) > 0 ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                        <span className="font-semibold">Tekshiruv:</span> {(q.reviewReasons || []).join(' ? ')}
                      </div>
                    ) : null}

                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-600">Savol rasmi (ixtiyoriy)</label>
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="file"
                          accept="image/*"
                          disabled={!!(q as any)._uploadingImage}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (file.size > 10 * 1024 * 1024) { alert('Rasm hajmi 10MB dan oshmasin.'); e.target.value=''; return; }
                            const setUploading = (v: boolean) => setQuestions((prev) => prev.map((item, idx) => idx === qIdx ? ({ ...item, _uploadingImage: v } as any) : item));
                            const compressImage = (f: File): Promise<Blob> => new Promise((resolve, reject) => {
                              const img = new Image();
                              const url = URL.createObjectURL(f);
                              img.onload = () => {
                                try {
                                  const maxSide = 1600;
                                  let { width, height } = img;
                                  const scale = Math.min(1, maxSide / Math.max(width, height));
                                  width = Math.max(1, Math.round(width * scale));
                                  height = Math.max(1, Math.round(height * scale));
                                  const canvas = document.createElement('canvas');
                                  canvas.width = width; canvas.height = height;
                                  const ctx = canvas.getContext('2d');
                                  if (!ctx) { URL.revokeObjectURL(url); reject(new Error('Canvas not supported')); return; }
                                  ctx.drawImage(img, 0, 0, width, height);
                                  canvas.toBlob((blob) => {
                                    URL.revokeObjectURL(url);
                                    if (blob) resolve(blob);
                                    else reject(new Error('Rasmni siqib bo`lmadi'));
                                  }, 'image/webp', 0.82);
                                } catch (err) { URL.revokeObjectURL(url); reject(err as any); }
                              };
                              img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Rasmni o`qib bo`lmadi')); };
                              img.src = url;
                            });
                            try {
                              setUploading(true);
                              const blob = await compressImage(file);
                              const fd = new FormData();
                              const fname = (file.name.replace(/\.[^.]+$/, '') || 'question') + '.webp';
                              fd.append('image', blob, fname);
                              if (editingTestId) fd.append('testId', String(editingTestId));
                              const res = await apiRequest<{ url?: string; image?: string }>('/api/teacher/upload-image', { method: 'POST', body: fd });
                              const imageUrl = String(res.url || res.image || '').trim();
                              if (!imageUrl) throw new Error('Rasm URL qaytmadi');
                              setQuestions((prev) => prev.map((item, idx) => idx === qIdx ? { ...item, image: imageUrl } : item));
                            } catch (err: any) {
                              alert(err?.message || 'Rasm yuklashda xatolik yuz berdi.');
                            } finally {
                              setUploading(false);
                              e.target.value = '';
                            }
                          }}
                          className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-sky-700 hover:file:bg-sky-100 disabled:opacity-60"
                        />
                        {(q as any)._uploadingImage ? <span className="text-xs text-sky-700">Yuklanmoqda...</span> : null}
                        {q.image ? (
                          <button
                            type="button"
                            onClick={() => setQuestions((prev) => prev.map((item, idx) => idx === qIdx ? { ...item, image: '' } : item))}
                            className="text-xs font-medium text-rose-600 hover:text-rose-700"
                          >
                            Rasmni olib tashlash
                          </button>
                        ) : null}
                      </div>
                      {q.image ? (
                        <img src={resolveUrl(q.image)} alt="Savol rasmi" className="max-h-56 rounded-xl border border-slate-200 bg-white object-contain" />
                      ) : null}
                    </div>

                    {(q.questionType === 'single_choice' || q.questionType === 'multiple_choice') && (
                      <div className="space-y-2.5">
                        <p className="text-xs text-slate-500">
                          {q.questionType === 'single_choice'
                            ? 'To‘g‘ri javobni belgilang (1 ta)'
                            : 'Barcha to‘g‘ri javoblarni belgilang'}
                        </p>
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-2.5">
                            <input
                              type={q.questionType === 'single_choice' ? 'radio' : 'checkbox'}
                              name={`q-correct-${qIdx}`}
                              checked={opt.isCorrect}
                              onChange={() => {
                                setQuestions((prev) =>
                                  prev.map((item, idx) => {
                                    if (idx !== qIdx) return item;
                                    return {
                                      ...item,
                                      options: item.options.map((o, i) =>
                                        q.questionType === 'single_choice'
                                          ? { ...o, isCorrect: i === oIdx }
                                          : i === oIdx
                                          ? { ...o, isCorrect: !o.isCorrect }
                                          : o
                                      ),
                                    };
                                  })
                                );
                              }}
                              className="w-4 h-4 accent-slate-900"
                            />
                            <input
                              type="text"
                              value={opt.optionText}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuestions((prev) =>
                                  prev.map((item, idx) =>
                                    idx === qIdx
                                      ? {
                                          ...item,
                                          options: item.options.map((o, i) =>
                                            i === oIdx ? { ...o, optionText: val } : o
                                          ),
                                        }
                                      : item
                                  )
                                );
                              }}
                              placeholder={`${String.fromCharCode(65 + oIdx)} varianti`}
                              className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                            />
                            {q.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQuestions((prev) =>
                                    prev.map((item, idx) =>
                                      idx === qIdx
                                        ? { ...item, options: item.options.filter((_, i) => i !== oIdx) }
                                        : item
                                    )
                                  )
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.map((item, idx) =>
                                idx === qIdx
                                  ? { ...item, options: [...item.options, { optionText: '', isCorrect: false }] }
                                  : item
                              )
                            )
                          }
                          className="text-xs font-medium text-sky-700 hover:text-sky-900"
                        >
                          + Variant qo‘shish
                        </button>
                      </div>
                    )}

                    {q.questionType === 'true_false' && (
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-slate-600">To‘g‘ri javob:</span>
                        {['ha', 'yoq'].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() =>
                              setQuestions((prev) =>
                                prev.map((item, idx) =>
                                  idx === qIdx ? { ...item, correctTextAnswer: val } : item
                                )
                              )
                            }
                            className={`px-4 py-1.5 rounded-lg text-xs font-semibold border ${
                              q.correctTextAnswer === val
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            {val === 'ha' ? 'Ha' : 'Yo‘q'}
                          </button>
                        ))}
                      </div>
                    )}

                    {q.questionType === 'text' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">
                          To‘g‘ri matnli javob (bir nechta variant bo‘lsa | bilan ajrating)
                        </label>
                        <input
                          type="text"
                          value={q.correctTextAnswer}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, idx) =>
                                idx === qIdx ? { ...item, correctTextAnswer: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Masalan: Toshkent"
                          className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="glass-surface-strong rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Yana savol qo‘shish</span>
                </button>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={saveLoading}
                    onClick={() => handleSaveTest(testStatus)}
                    className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Saqlash ({testStatus === 'draft' ? 'Qoralama' : testStatus === 'scheduled' ? 'Rejalashtirilgan' : 'Faol'})</span>
                  </button>
                  <button
                    type="button"
                    disabled={saveLoading}
                    onClick={() => handleSaveTest('active')}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] hover:brightness-110 text-white text-sm font-bold shadow-[0_10px_22px_-12px_rgba(39,80,180,.6)] transition-all disabled:opacity-60"
                  >
                    {saveLoading ? 'Saqlanmoqda...' : 'Saqlash va faollashtirish'}
                  </button>
                </div>
                </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 3: MY TESTS */}
          {/* ===================================== */}
          {activeTab === 'tests' && (
            <motion.div
              key="tests"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Mening testlarim</h1>
                  <p className="text-sm text-slate-500 mt-0.5">Yaratgan barcha testlaringizni boshqaring</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetBuilder();
                    setActiveTab('create');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] hover:brightness-110 text-white text-sm font-bold flex items-center gap-2 shadow-[0_10px_22px_-12px_rgba(39,80,180,.6)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Test yaratish</span>
                </button>
              </div>

              {testsLoading ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Yuklanmoqda...
                </div>
              ) : tests.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                  <p className="text-base font-semibold text-slate-900">Hali testlar yaratilmagan</p>
                  <p className="text-sm text-slate-500">Birinchi testingizni yaratish uchun tugmani bosing.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tests.map((t, idx) => (
                    <motion.div
                      key={t.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      whileHover={{ y: -3 }}
                      className="glass-surface-strong rounded-[1.65rem] p-6 space-y-4 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)] transition-all hover:-translate-y-0.5 hover:shadow-[0_28px_60px_-32px_rgba(25,45,100,.4)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-medium text-sky-700">{t.subject_name}</span>
                            <span aria-hidden="true">·</span>
                            <span>{t.class_name}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                t.status === 'active'
                                  ? 'text-emerald-700 font-semibold'
                                  : t.status === 'blocked'
                                  ? 'text-rose-600 font-semibold'
                                  : 'text-slate-600'
                              }
                            >
                              {statusText(t.status)}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900 mt-1">{t.title}</h3>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span>{t.question_count} ta savol</span>
                        <span>{t.duration_minutes} daqiqa</span>
                        <span>{t.submission_count} ta natija</span>
                        <span>Max urinish: {t.max_attempts}</span>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditTest(t.id)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Tahrirlash</span>
                          </button>

                          {t.status !== 'blocked' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleTestStatusToggle(t, t.status === 'active' ? 'draft' : 'active')
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                t.status === 'active'
                                  ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              {t.status === 'active' ? 'To‘xtatish' : 'Faollashtirish'}
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setDeleteTestTarget(t)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          aria-label="O‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 4: STUDENT RESULTS & EXPORTS */}
          {/* ===================================== */}
          {activeTab === 'results' && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">O‘quvchilar natijalari</h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Faqat sizning testlaringiz natijalari va eksport hujjatlari
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={results.length === 0}
                    onClick={() => exportResultsToExcel(results, 'oqituvchi_natijalari')}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    disabled={results.length === 0}
                    onClick={() => exportResultsToWord(results, wordExportMeta)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] hover:brightness-110 text-white text-xs font-bold flex items-center gap-2 shadow-sm disabled:opacity-50"
                  >
                    <FileText className="w-4 h-4 text-sky-300" />
                    <span>Word (.docx)</span>
                  </button>
                </div>
              </div>

              {resultsError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {resultsError}
                </div>
              )}

              {/* Filters */}
              <div className="glass-surface-strong rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={filterClassId}
                  onChange={(e) => setFilterClassId(e.target.value)}
                  className="px-3 py-2 text-sm bg-white/75 border border-white/90 rounded-xl"
                >
                  <option value="">Barcha sinflar</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterSubjectId}
                  onChange={(e) => setFilterSubjectId(e.target.value)}
                  className="px-3 py-2 text-sm bg-white/75 border border-white/90 rounded-xl"
                >
                  <option value="">Barcha fanlar</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterTestId}
                  onChange={(e) => setFilterTestId(e.target.value)}
                  className="px-3 py-2 text-sm bg-white/75 border border-white/90 rounded-xl"
                >
                  <option value="">Barcha testlar</option>
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.class_name})
                    </option>
                  ))}
                </select>
              </div>

              {/* Results Table */}
              <div className="glass-surface-strong rounded-[1.65rem] overflow-hidden border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                {resultsLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">Natijalar yuklanmoqda...</div>
                ) : results.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    Tanlangan filtr bo‘yicha natijalar topilmadi.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 bg-white/60 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">O‘quvchi</th>
                          <th className="py-3 px-3">Sinf</th>
                          <th className="py-3 px-3">Test</th>
                          <th className="py-3 px-3">Boshlangan / Yakunlangan</th>
                          <th className="py-3 px-3 text-right">Sarflangan</th>
                          <th className="py-3 px-3 text-right">To‘g‘ri / Noto‘g‘ri</th>
                          <th className="py-3 px-3 text-right">Foiz</th>
                          <th className="py-3 px-4 text-center">Baho</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 text-sm">
                        {results.map((r) => {
                          const isFlaggedRed = Boolean(r.is_terminated) || Number(r.violation_count) > 0;
                          return (
                            <tr
                              key={r.id}
                              className={
                                isFlaggedRed
                                  ? 'bg-rose-100/85 hover:bg-rose-100 text-rose-950 transition-colors'
                                  : 'hover:bg-white/60 transition-colors'
                              }
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-1.5">
                                  {isFlaggedRed && <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />}
                                  <button
                                    type="button"
                                    onClick={() => handleStudentNameClick(r)}
                                    className={`appearance-none border-0 bg-transparent p-0 text-left cursor-text ${
                                      isFlaggedRed
                                        ? 'font-bold text-rose-700'
                                        : 'font-medium text-slate-900'
                                    }`}
                                    aria-label={`${r.first_name} ${r.last_name}`}
                                  >
                                    {r.first_name} {r.last_name}
                                  </button>
                                </div>
                                <div className={`text-xs font-mono ${isFlaggedRed ? 'text-rose-600' : 'text-slate-400'}`}>
                                  {r.student_code}
                                  {isFlaggedRed ? ' · Testdan chiqarilgan (boshqa oynaga o‘tgan)' : ''}
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${isFlaggedRed ? 'text-rose-800 font-medium' : 'text-slate-700'}`}>
                                {r.class_name}
                              </td>
                              <td className="py-3 px-3">
                                <div className={`font-medium ${isFlaggedRed ? 'text-rose-900' : 'text-slate-900'}`}>
                                  {r.test_title}
                                </div>
                                <div className={`text-xs ${isFlaggedRed ? 'text-rose-700' : 'text-slate-500'}`}>
                                  {r.subject_name}
                                </div>
                              </td>
                              <td className={`py-3 px-3 text-xs tabular-nums ${isFlaggedRed ? 'text-rose-800' : 'text-slate-600'}`}>
                                <div>{formatDateTimeUz(r.started_at)}</div>
                                <div className={isFlaggedRed ? 'text-rose-600' : 'text-slate-400'}>
                                  {formatDateTimeUz(r.submitted_at)}
                                </div>
                              </td>
                              <td className={`py-3 px-3 text-right text-xs tabular-nums ${isFlaggedRed ? 'text-rose-800' : 'text-slate-600'}`}>
                                {formatDurationUz(r.time_spent_seconds)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                <span className="text-emerald-700 font-semibold">{r.correct_count}</span>
                                <span className="text-slate-400"> / </span>
                                <span className="text-rose-600 font-semibold">{r.wrong_count}</span>
                              </td>
                              <td className={`py-3 px-3 text-right font-mono font-semibold tabular-nums ${isFlaggedRed ? 'text-rose-800' : 'text-slate-900'}`}>
                                {(Number(r.percentage) || 0).toFixed(1)}%
                              </td>
                              <td className="py-3 px-4 text-center font-bold tabular-nums">
                                <span
                                  className={
                                    isFlaggedRed
                                      ? 'text-rose-700'
                                      : r.grade === '5'
                                      ? 'text-sky-700'
                                      : r.grade === '4'
                                      ? 'text-indigo-700'
                                      : r.grade === '3'
                                      ? 'text-slate-700'
                                      : 'text-rose-600'
                                  }
                                >
                                  {r.grade}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 5: STATISTICS */}
          {/* ===================================== */}
          {activeTab === 'statistics' && (
            <motion.div
              key="statistics"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Test statistikasi</h1>
                <p className="text-sm text-slate-500 mt-0.5">Testlar kesimida o‘zlashtirish va murakkab savollar tahlili</p>
              </div>

              {!statsData ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Statistika yuklanmoqda...
                </div>
              ) : (
                <>
                  <div className="glass-surface-strong rounded-[1.65rem] overflow-hidden border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                    <div className="px-6 py-4 border-b border-slate-100">
                      <h3 className="text-base font-semibold text-slate-900">Testlar bo‘yicha natijalar</h3>
                    </div>
                    {statsData.testStats.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">Hali testlar mavjud emas.</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                              <th className="py-3 px-4">Test</th>
                              <th className="py-3 px-3">Sinf</th>
                              <th className="py-3 px-3 text-right">Topshirganlar</th>
                              <th className="py-3 px-3 text-right">O‘rtacha %</th>
                              <th className="py-3 px-3 text-right">Min / Max</th>
                              <th className="py-3 px-4 text-right">5 / 4 / 3 / 2</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {statsData.testStats.map((row) => (
                              <tr key={row.id}>
                                <td className="py-3 px-4">
                                  <div className="font-medium text-slate-900">{row.title}</div>
                                  <div className="text-xs text-slate-500">{row.subject_name}</div>
                                </td>
                                <td className="py-3 px-3 text-slate-700">{row.class_name}</td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums">{row.submissions}</td>
                                <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                                  {row.avg_percentage}%
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                                  {row.min_percentage !== null ? `${row.min_percentage}% / ${row.max_percentage}%` : '—'}
                                </td>
                                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                  {row.grade_5} / {row.grade_4} / {row.grade_3} / {row.grade_2}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100">
                      <h3 className="text-base font-semibold text-slate-900">Eng ko‘p xato qilingan savollar</h3>
                    </div>
                    {statsData.questionAccuracy.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">Hali yetarli javoblar mavjud emas.</div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {statsData.questionAccuracy.map((q) => {
                          const rate = Math.round((q.correct_answers / q.total_answers) * 100);
                          return (
                            <div key={q.id} className="p-4 px-6 flex items-center justify-between gap-4">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">{q.question_text}</p>
                                <p className="text-xs text-slate-500 mt-0.5">{q.test_title}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                                  {rate}% to‘g‘ri
                                </span>
                                <p className="text-xs text-slate-400 tabular-nums">
                                  {q.correct_answers} / {q.total_answers}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 6: VIOLATION LOGS */}
          {/* ===================================== */}
          {activeTab === 'violations' && (
            <motion.div
              key="violations"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Nazorat ogohlantirishlari</h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Test vaqtida boshqa oyna yoki tabga o‘tgan o‘quvchilar hodisalari
                </p>
              </div>

              <div className="glass-surface-strong rounded-[1.65rem] overflow-hidden border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
                {violationsLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">Yuklanmoqda...</div>
                ) : violations.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    Hozircha hech qanday nazorat ogohlantirishi qayd etilmagan.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/60">
                    {violations.map((v) => {
                      const isRed = v.event_type !== 'tab_returned' || v.is_terminated === 1;
                      const evLabel =
                        v.event_type === 'tab_hidden'
                          ? 'Boshqa tabga o‘tdi (Testdan chiqarildi)'
                          : v.event_type === 'window_blur'
                          ? 'Oynadan chiqdi (Testdan chiqarildi)'
                          : 'Test sahifasiga qaytdi';
                      return (
                        <div
                          key={v.id}
                          className={`p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                            isRed ? 'bg-rose-100/80 hover:bg-rose-100' : 'hover:bg-white/60'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {isRed && <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />}
                              <span className={`text-sm ${isRed ? 'font-bold text-rose-700' : 'font-semibold text-slate-900'}`}>
                                {v.first_name} {v.last_name}
                              </span>
                              <span className={`text-xs ${isRed ? 'text-rose-700' : 'text-slate-500'}`}>· {v.class_name}</span>
                              <span className={`text-xs font-mono ${isRed ? 'text-rose-600' : 'text-slate-400'}`}>· {v.student_code}</span>
                            </div>
                            <p className={`text-xs ${isRed ? 'text-rose-800' : 'text-slate-600'}`}>
                              <span className={v.event_type === 'tab_returned' ? 'text-sky-700' : 'text-rose-700 font-bold'}>
                                {evLabel}
                              </span>{' '}
                              — {v.test_title}
                            </p>
                            <p className={`text-xs font-mono tabular-nums ${isRed ? 'text-rose-600' : 'text-slate-400'}`}>
                              {formatDateTimeUz(v.occurred_at)}
                            </p>
                          </div>

                          {v.reviewed_by_teacher === 1 ? (
                            <span className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Ko‘rib chiqilgan</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReviewViolation(v.id)}
                              className="px-3 py-1.5 rounded-xl bg-white/85 border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-white"
                            >
                              Ko‘rib chiqildi
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ===================================== */}
          {/* TAB 7: PROFILE SETTINGS */}
          {/* ===================================== */}
          {activeTab === 'people' && (
            <PeopleManager scope="teacher" />
          )}

          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="max-w-2xl space-y-6"
            >
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Profil sozlamalari</h1>
                <p className="text-sm text-slate-500 mt-0.5">Shaxsiy ma’lumotlaringiz va xavfsizlik</p>
              </div>

              <div className="glass-surface-strong rounded-3xl p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-4 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">Login</p>
                    <p className="font-mono font-medium text-slate-900 mt-0.5">{teacherProfile.username}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Biriktirilgan fanlar</p>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {teacherProfile.subjectNames.join(', ') || 'Belgilanmagan'}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Dars beradigan sinflar</p>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {teacherProfile.assignedClasses.join(', ') || 'Barcha sinflar'}
                    </p>
                  </div>
                </div>

                {profStatus && (
                  <div
                    className={`p-3 rounded-xl text-sm border ${
                      profStatus.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {profStatus.text}
                  </div>
                )}

                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Ism</label>
                      <input
                        type="text"
                        required
                        value={profFirst}
                        onChange={(e) => setProfFirst(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Familiya</label>
                      <input
                        type="text"
                        required
                        value={profLast}
                        onChange={(e) => setProfLast(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Telefon raqam</label>
                    <input
                      type="text"
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Qisqacha ma’lumot</label>
                    <textarea
                      rows={2}
                      value={profBio}
                      onChange={(e) => setProfBio(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                    <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                      O‘quvchi test yakunlagandan keyin login yopiladi (daqiqa)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      step={1}
                      required
                      value={studentLoginLockMinutes}
                      onChange={(e) => setStudentLoginLockMinutes(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-indigo-100 rounded-xl"
                    />
                    <p className="text-xs text-slate-500 mt-1.5">Standart: 25. `0` qo‘ysangiz yopilish o‘chadi.</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <p className="text-xs font-semibold text-slate-700">Parolni o‘zgartirish (ixtiyoriy)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="password"
                        value={curPass}
                        onChange={(e) => setCurPass(e.target.value)}
                        placeholder="Joriy parol"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                      />
                      <input
                        type="password"
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder="Yangi parol (kamida 8 belgi)"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                    >
                      O‘zgarishlarni saqlash
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {editingResult && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !editResultLoading) {
              setEditingResult(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="result-edit-title"
            className="w-full max-w-md space-y-5 rounded-3xl border border-white/70 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="result-edit-title" className="text-lg font-bold text-slate-900">
                  Natijani tahrirlash
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {editingResult.first_name} {editingResult.last_name}
                </p>
                <p className="text-xs text-slate-500">{editingResult.test_title}</p>
              </div>
              <button
                type="button"
                disabled={editResultLoading}
                onClick={() => setEditingResult(null)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                aria-label="Yopish"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="result-edit-correct" className="mb-1.5 block text-sm font-medium text-slate-700">
                To‘g‘ri javoblar soni
              </label>
              <input
                id="result-edit-correct"
                type="number"
                min={0}
                max={editingResult.total_questions}
                step={1}
                value={editCorrectCount}
                onChange={(event) => setEditCorrectCount(event.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <p className="mt-1 text-xs text-slate-400">
                Jami savollar: {editingResult.total_questions}
              </p>
            </div>

            <div>
              <label htmlFor="result-edit-percentage" className="mb-1.5 block text-sm font-medium text-slate-700">
                Foiz
              </label>
              <input
                id="result-edit-percentage"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={editPercentage}
                onChange={(event) => setEditPercentage(event.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="result-edit-grade" className="mb-1.5 block text-sm font-medium text-slate-700">
                Baho
              </label>
              <select
                id="result-edit-grade"
                value={editGrade}
                onChange={(event) => setEditGrade(event.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="">Foiz bo‘yicha avtomatik</option>
                <option value="5">5 — a’lo</option>
                <option value="4">4 — yaxshi</option>
                <option value="3">3 — qoniqarli</option>
                <option value="2">2 — qoniqarsiz</option>
              </select>
            </div>

            {editResultError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                {editResultError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={editResultLoading}
                onClick={() => setEditingResult(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={editResultLoading}
                onClick={handleSaveResultEdit}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editResultLoading ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTestTarget)}
        danger
        title="Testni o‘chirish"
        message={`"${deleteTestTarget?.title}" testini va unga tegishli barcha savollar hamda natijalarni o‘chirmoqchimisiz?`}
        confirmLabel="Ha, o‘chirish"
        onConfirm={handleConfirmDeleteTest}
        onCancel={() => setDeleteTestTarget(null)}
      />
    </div>
  );
}
