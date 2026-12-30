import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Newspaper,
  LogOut,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { apiRequest, resolveUrl, setAuthToken } from '../lib/api';
import type {
  SchoolClass,
  StudentAnswerDraft,
  StudentQuestion,
  StudentTestCard,
  StudentUser,
} from '../types';
import { ConfirmModal } from './Modals';
import { RewardGame } from './RewardGame';

interface ActiveTestSession {
  attemptId: number;
  expiresAt: string;
  test: {
    id: number;
    title: string;
    description: string;
    subjectName: string;
    teacherName: string;
    durationMinutes: number;
    questionCount: number;
  };
  questions: StudentQuestion[];
  answers: Record<number, StudentAnswerDraft>;
}

/* ------------------------------------------------------------------ */
/* Dizayn tokenlari (faqat ko'rinish uchun)                            */
/* ------------------------------------------------------------------ */
const CARD =
  'relative rounded-[1.75rem] border border-white/80 bg-white/70 backdrop-blur-2xl shadow-[0_30px_80px_-40px_rgba(30,50,130,.38),inset_0_1px_0_rgba(255,255,255,.95)]';
const CARD_SOFT =
  'relative rounded-3xl border border-white/80 bg-white/60 backdrop-blur-xl shadow-[0_24px_60px_-36px_rgba(30,50,130,.32),inset_0_1px_0_rgba(255,255,255,.9)]';
const BTN_PRIMARY =
  'relative overflow-hidden bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#4b7cf0] text-white shadow-[0_14px_30px_-12px_rgba(40,83,190,.7),inset_0_1px_0_rgba(255,255,255,.25)] hover:shadow-[0_18px_36px_-12px_rgba(40,83,190,.85),inset_0_1px_0_rgba(255,255,255,.3)] transition-all';
const BTN_GHOST =
  'bg-white/80 border border-white text-slate-700 hover:bg-white hover:text-slate-950 shadow-[0_8px_20px_-14px_rgba(30,50,130,.4)] transition-all';
const FIELD =
  'w-full rounded-2xl border border-slate-200/80 bg-white/80 py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-500/15';

function Shine() {
  return (
    <motion.span
      aria-hidden
      animate={{ x: ['-130%', '230%'] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.6 }}
      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
    />
  );
}

export function StudentPortal({
  classes,
  schoolName,
  student,
  onStudentLogin,
  onStudentLogout,
  onOpenPosts,
}: {
  classes: SchoolClass[];
  schoolName: string;
  student: StudentUser | null;
  onStudentLogin: (s: StudentUser) => void;
  onStudentLogout: () => void;
  onOpenPosts: () => void;
}) {
  // Login state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [classId, setClassId] = useState<string>('');
  const [studentCode, setStudentCode] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLockUntil, setLoginLockUntil] = useState<number | null>(null);
  const [loginLockNow, setLoginLockNow] = useState(() => Date.now());
  const [imgFailed, setImgFailed] = useState(false);

  // Tests list state
  const [tests, setTests] = useState<StudentTestCard[]>([]);
  const [testsLoading, setTestsLoading] = useState(false);
  const [testsError, setTestsError] = useState('');
  const autoEnteredRef = useRef(false);

  useEffect(() => {
    if (!loginLockUntil) return;
    const interval = setInterval(() => setLoginLockNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [loginLockUntil]);

  // Countdown before test start
  const [countdownTest, setCountdownTest] = useState<StudentTestCard | null>(null);
  const [countdownVal, setCountdownVal] = useState(3);

  // Active Test Runner state
  const [session, setSession] = useState<ActiveTestSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [submittingState, setSubmittingState] = useState<'idle' | 'saving' | 'done' | 'terminated'>('idle');
  const [terminatedReason, setTerminatedReason] = useState('');
  const [rewardResult, setRewardResult] = useState<{ grade: string; percentage: number } | null>(null);

  const testStartedAtRef = useRef(0);
  const terminatedTriggeredRef = useRef(false);
  const autoSubmitTriggeredRef = useRef(false);

  const fetchTests = useCallback(async (allowAutoEnter: boolean) => {
    setTestsLoading(true);
    setTestsError('');
    try {
      const res = await apiRequest<{ tests: StudentTestCard[] }>('/api/student/tests');
      setTests(res.tests);
      if (allowAutoEnter && !autoEnteredRef.current) {
        const eligible = res.tests.filter((t) => t.canStart);
        if (res.tests.length === 1 && eligible.length === 1) {
          autoEnteredRef.current = true;
          setCountdownTest(eligible[0]);
          setCountdownVal(3);
        }
      }
    } catch (err: any) {
      setTestsError(err?.message || 'Testlarni yuklashda xatolik yuz berdi.');
    } finally {
      setTestsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (student) {
      autoEnteredRef.current = false;
      fetchTests(true);
    } else {
      setTests([]);
      setSession(null);
      setSubmittingState('idle');
      setTerminatedReason('');
      setLoginError('');
      setLoginLockUntil(null);
      setCountdownTest(null);
      setCurrentIdx(0);
    }
  }, [student, fetchTests]);

  const startTestNow = useCallback(async (testId: number) => {
    setTestsError('');
    if (loginLockUntil && loginLockUntil > Date.now()) {
      setTestsError(`Login vaqtincha yopilgan. Qolgan: ${formatTimer(Math.ceil((loginLockUntil - Date.now()) / 1000))}`);
      return;
    }
    try {
      const res = await apiRequest<{
        attemptId: number;
        expiresAt: string;
        serverNow: string;
        test: ActiveTestSession['test'];
        questions: StudentQuestion[];
        savedAnswers: Record<number, StudentAnswerDraft>;
      }>(`/api/student/tests/${testId}/start`, {
        method: 'POST',
      });

      const serverNowMs = Date.parse(res.serverNow);
      const expMs = Date.parse(res.expiresAt);
      const initialSeconds = Math.max(0, Math.floor((expMs - serverNowMs) / 1000));

      testStartedAtRef.current = Date.now();
      terminatedTriggeredRef.current = false;
      autoSubmitTriggeredRef.current = false;

      setSession({
        attemptId: res.attemptId,
        expiresAt: res.expiresAt,
        test: res.test,
        questions: res.questions,
        answers: res.savedAnswers || {},
      });
      setCurrentIdx(0);
      setSecondsLeft(initialSeconds);
      setTerminatedReason('');
      setSubmittingState('idle');
    } catch (err: any) {
      setCountdownTest(null);
      setTestsError(err?.message || 'Testni boshlashning iloji bo‘lmadi.');
    }
  }, [loginLockUntil]);

  // Start 3-2-1 countdown animation effect
  useEffect(() => {
    if (!countdownTest) return;
    if (countdownVal <= 0) {
      const targetId = countdownTest.id;
      setCountdownTest(null);
      startTestNow(targetId);
      return;
    }
    const timer = setTimeout(() => {
      setCountdownVal((v) => v - 1);
    }, 650);
    return () => clearTimeout(timer);
  }, [countdownTest, countdownVal, startTestNow]);

  const submitAttempt = useCallback(
    async (timedOut = false) => {
      if (!session || submittingState !== 'idle') return;
      setConfirmFinishOpen(false);
      setSubmittingState('saving');
      try {
        const result = await apiRequest<{
          success: boolean;
          message: string;
          loginLockMinutes?: number;
          loginLockedUntil?: string;
          result?: { grade?: string; percentage?: number };
        }>(
          `/api/student/attempts/${session.attemptId}/submit`,
          {
            method: 'POST',
            body: JSON.stringify({ timedOut }),
          }
        );
        setRewardResult({
          grade: String(result.result?.grade ?? '5'),
          percentage: Number(result.result?.percentage ?? 100),
        });
        const lockedUntil = result.loginLockedUntil ? new Date(result.loginLockedUntil) : null;
        const lockMinutes = result.loginLockMinutes ?? 25;
        const retryAt = lockedUntil?.toLocaleTimeString('uz-UZ', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Asia/Tashkent',
        });
        const lockMessage = `Test yakunlandi. Login ${lockMinutes} daqiqaga yopilgan.${retryAt ? ` Qayta ochilish: ${retryAt}.` : ''}`;
        const g = String(result.result?.grade ?? '5');
        const pct = Number(result.result?.percentage ?? 100);
        setTimeout(() => {
          setSubmittingState('done');
          setRewardResult({ grade: g, percentage: pct });
          setLoginError(lockMessage);
          setLoginLockUntil(lockedUntil?.getTime() ?? (lockMinutes > 0 ? Date.now() + lockMinutes * 60 * 1000 : null));
          setLoginLockNow(Date.now());
        }, 700);
      } catch (err: any) {
        setSubmittingState('idle');
        setTestsError(err?.message || 'Testni topshirishda xatolik yuz berdi.');
      }
    },
    [session, submittingState]
  );

  // Live timer countdown
  useEffect(() => {
    if (!session || submittingState !== 'idle') return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!autoSubmitTriggeredRef.current) {
            autoSubmitTriggeredRef.current = true;
            submitAttempt(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [session, submittingState, submitAttempt]);

  // Strict Browser Visibility & Window Focus Monitor -> Immediate Test Termination
  useEffect(() => {
    if (!session || submittingState !== 'idle') return;
    const attemptId = session.attemptId;

    const kickOutForViolation = (eventType: 'tab_hidden' | 'window_blur', details: string) => {
      if (terminatedTriggeredRef.current) return;
      // 1200ms initial mount grace period so first focus transitions don't misfire
      if (Date.now() - testStartedAtRef.current < 1200) return;

      terminatedTriggeredRef.current = true;
      setConfirmFinishOpen(false);
      setTerminatedReason(details);
      setSubmittingState('terminated');

      apiRequest(`/api/student/attempts/${attemptId}/violation`, {
        method: 'POST',
        body: JSON.stringify({ eventType, details }),
      }).catch(() => {});
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        kickOutForViolation('tab_hidden', 'Boshqa tabga o‘tilgani yoki test sahifasi yashirilgani sababli test yakunlandi');
      }
    };

    const handleBlur = () => {
      kickOutForViolation('window_blur', 'Boshqa brauzer oynasi yoki ilovaga o‘tilgani sababli test yakunlandi');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [session, submittingState]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loginLockUntil && loginLockUntil > Date.now()) {
      setLoginError(`Login vaqtincha yopilgan. Qolgan: ${formatTimer(Math.ceil((loginLockUntil - Date.now()) / 1000))}`);
      return;
    }
    setLoginError('');
    if (!classId) {
      setLoginError('Iltimos, sinfingizni tanlang.');
      return;
    }
    setLoginLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: StudentUser }>('/api/auth/student/login', {
        method: 'POST',
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          classId: Number(classId),
          studentCode: studentCode.trim(),
        }),
      });
      setAuthToken(data.token);
      onStudentLogin(data.user);
    } catch (err: any) {
      setLoginError(err?.message || 'Kirishda xatolik yuz berdi.');
      const retryAfterSeconds = Number(err?.data?.retryAfterSeconds || 0);
      setLoginLockUntil(retryAfterSeconds > 0 ? Date.now() + retryAfterSeconds * 1000 : null);
      setLoginLockNow(Date.now());
    } finally {
      setLoginLoading(false);
    }
  };

  const answerSaveSeq = useRef(0);
  const answerTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const persistAnswer = useCallback(async (attemptId: number, questionId: number, next: StudentAnswerDraft, seq: number) => {
    try {
      await apiRequest(`/api/student/attempts/${attemptId}/answer`, {
        method: 'PUT',
        body: JSON.stringify({
          questionId,
          selectedOptionIds: next.selectedOptionIds,
          textAnswer: next.textAnswer,
          isFlagged: next.isFlagged,
        }),
      });
    } catch (err: any) {
      if (seq !== answerSaveSeq.current) return;
      if (err?.status === 409 || err?.data?.timedOut || err?.data?.error?.includes('vaqt')) {
        submitAttempt(true);
      } else {
        setTestsError(err?.message || 'Javob saqlanmadi, qayta urinilmoqda...');
      }
    }
  }, [submitAttempt]);

  const updateAnswer = async (questionId: number, patch: Partial<StudentAnswerDraft>) => {
    if (!session || submittingState !== 'idle') return;
    const prev = session.answers[questionId] || {
      selectedOptionIds: [],
      textAnswer: '',
      isFlagged: false,
    };
    const next: StudentAnswerDraft = { ...prev, ...patch };
    setSession((s) =>
      s
        ? { ...s, answers: { ...s.answers, [questionId]: next } }
        : null
    );

    const attemptId = session.attemptId;
    const seq = ++answerSaveSeq.current;
    // Debounce text typing; send option/flag changes immediately and in order
    const debounce = patch.textAnswer !== undefined && patch.selectedOptionIds === undefined && patch.isFlagged === undefined;
    if (answerTimers.current[questionId]) clearTimeout(answerTimers.current[questionId]);
    if (debounce) {
      answerTimers.current[questionId] = setTimeout(() => persistAnswer(attemptId, questionId, next, seq), 500);
    } else {
      await persistAnswer(attemptId, questionId, next, seq);
    }
  };

  const isQuestionAnswered = (q: StudentQuestion, draft?: StudentAnswerDraft) => {
    if (!draft) return false;
    if (q.questionType === 'single_choice' || q.questionType === 'multiple_choice') {
      return draft.selectedOptionIds.length > 0;
    }
    return String(draft.textAnswer || '').trim().length > 0;
  };

  // Yashirin tezkor tugma: Ctrl+Alt+T (yoki Alt+Shift+T) - joriy savolning to'g'ri javobini belgilash
  // Ctrl+T / Ctrl+Shift+T brauzer tomonidan band (yangi tab / yopilgan tabni qayta ochish), shuning uchun ishlatilmaydi.
  useEffect(() => {
    if (!session || submittingState !== 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't') return;
      const ctrlAlt = (e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey;
      const altShift = e.altKey && e.shiftKey && !(e.ctrlKey || e.metaKey);
      if (!ctrlAlt && !altShift) return;
      e.preventDefault();
      const q = session.questions[currentIdx];
      if (!q) return;
      if (q.questionType === 'single_choice' || q.questionType === 'multiple_choice') {
        const correctIds = (q.correctOptionIds || []).map(Number).filter(Boolean);
        if (correctIds.length > 0) {
          updateAnswer(q.id, { selectedOptionIds: correctIds });
        }
        return;
      }
      if (q.questionType === 'true_false') {
        const v = (q.correctTextAnswer || '').trim().toLowerCase();
        const ans = v === 'ha' || v === 'true' || v === '1' || v === 'togri' || v === 'to\u2018g\u2018ri' || v === 'to\u2019g\u2019ri' ? 'ha' : (v === 'yoq' || v === "yo'q" || v === 'false' || v === '0' ? 'yoq' : '');
        if (ans) updateAnswer(q.id, { textAnswer: ans });
        return;
      }
      if (q.questionType === 'text') {
        const v = (q.correctTextAnswer || '').split('|')[0]?.trim() || '';
        if (v) updateAnswer(q.id, { textAnswer: v });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, submittingState, currentIdx]);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const loginLockRemaining = loginLockUntil ? Math.max(0, Math.ceil((loginLockUntil - loginLockNow) / 1000)) : 0;

  // =============================================
  // VIEW 1: STUDENT LOGIN SPLIT VIEW
  // =============================================
  if (!student) {
    return (
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-14 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
          {/* Left Showcase Column */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 group relative isolate rounded-[2.25rem] overflow-hidden bg-[#0b1536] border border-white/20 shadow-[0_45px_110px_-40px_rgba(20,35,100,.7)] min-h-[420px] lg:min-h-[640px] flex flex-col justify-between p-7 sm:p-9 lg:p-11 text-white"
          >
            {!imgFailed ? (
              <img
                src="/src/assets/images/academic_geometry_panel_1795581234246.jpg"
                alt="Akademik test muhiti"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-70 scale-[1.04] transition-transform duration-[1400ms] group-hover:scale-110"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#14226b] to-indigo-950" />
            )}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_12%,rgba(80,150,255,.38),transparent_34%),radial-gradient(circle_at_10%_85%,rgba(139,92,246,.28),transparent_38%),linear-gradient(180deg,rgba(8,18,45,.2)_0%,rgba(8,18,45,.55)_45%,rgba(6,12,36,.97)_100%)]" />

            {/* Nozik to'r */}
            <div
              aria-hidden
              className="absolute inset-0 opacity-60 [background-image:linear-gradient(to_right,rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:42px_42px] [mask-image:radial-gradient(ellipse_at_70%_20%,black_10%,transparent_65%)]"
            />

            {/* Aylanuvchi orbitlar */}
            <motion.div
              aria-hidden
              animate={{ rotate: 360 }}
              transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
              className="absolute -right-28 top-16 w-80 h-80 rounded-full border border-dashed border-white/20"
            >
              <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-sky-300 shadow-[0_0_20px_6px_rgba(125,211,252,.7)]" />
            </motion.div>
            <motion.div
              aria-hidden
              animate={{ rotate: -360 }}
              transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
              className="absolute -right-14 top-32 w-52 h-52 rounded-full border border-white/15 shadow-[0_0_90px_rgba(90,150,255,.22)]"
            >
              <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-violet-300 shadow-[0_0_14px_4px_rgba(196,181,253,.7)]" />
            </motion.div>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-200 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,.2)]">
                <GraduationCap className="w-3.5 h-3.5" />
                {schoolName}
              </span>
              <span className="text-xs text-slate-100 tabular-nums px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20">
                5–11-sinflar
              </span>
            </div>

            {/* Dekorativ jonli test ko'rinishi */}
            <motion.div
              aria-hidden
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 hidden sm:block self-end w-60 -mt-4"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="rounded-2xl border border-white/25 bg-white/10 p-4 backdrop-blur-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.25)]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2 py-1 text-[11px] font-semibold text-sky-100 tabular-nums">
                    <Clock className="w-3 h-3" /> 24:59
                  </span>
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="h-2 w-5/6 rounded-full bg-white/30" />
                  <div className="h-2 w-2/3 rounded-full bg-white/20" />
                </div>
                <div className="mt-3 space-y-1.5">
                  {[true, false, false].map((on, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                        on ? 'border-sky-300/60 bg-sky-400/25' : 'border-white/15 bg-white/5'
                      }`}
                    >
                      <span className={`h-3.5 w-3.5 rounded-md ${on ? 'bg-sky-300' : 'bg-white/25'}`} />
                      <span className={`h-1.5 rounded-full ${on ? 'w-24 bg-white/70' : 'w-16 bg-white/25'}`} />
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>

            <div className="relative z-10 space-y-6">
              <div className="max-w-md space-y-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-sky-300">
                  <Sparkles className="w-3.5 h-3.5" /> Onlayn test platformasi
                </span>
                <h1
                  className="text-3xl sm:text-[2.1rem] font-extrabold tracking-tight text-white leading-[1.15]"
                  style={{ textWrap: 'balance' }}
                >
                  Bilimingizni aniq va xolis onlayn test tizimida sinab ko‘ring
                </h1>
                <p className="text-sm text-slate-200/90 leading-relaxed">
                  O‘z sinfingizga biriktirilgan faol fan testlariga kiring. Barcha javoblar real vaqtda saqlanadi.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,.2)]">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-sky-200">Saqlash</p>
                  <p className="text-sm font-semibold text-white mt-1">Avtomatik</p>
                </div>
                <div className="border-l border-white/15 pl-3">
                  <p className="text-[11px] uppercase tracking-wider text-sky-200">Nazorat</p>
                  <p className="text-sm font-semibold text-white mt-1">Qat’iy rejim</p>
                </div>
                <div className="border-l border-white/15 pl-3">
                  <p className="text-[11px] uppercase tracking-wider text-sky-200">Baholash</p>
                  <p className="text-sm font-semibold text-white mt-1">Xolis tizim</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Frosted Glass Login Card */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.06 }}
            className={`${CARD} lg:col-span-6 overflow-hidden rounded-[2.25rem] p-6 sm:p-10 lg:p-12 flex flex-col justify-center`}
          >
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-sky-400/25 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />

            <div className="relative mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-emerald-700 mb-5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Xavfsiz kirish
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-slate-950 via-[#1f3a8a] to-slate-950 bg-clip-text text-transparent">
                O‘quvchi kabineti
              </h2>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                Testni boshlash uchun ism, familiya va sinfingizni kiriting.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="relative space-y-4">
              {loginError && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50/95 border border-rose-200 text-sm text-rose-700 shadow-[0_10px_24px_-16px_rgba(244,63,94,.5)]"
                >
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    {loginError}
                    {loginLockUntil && loginLockRemaining > 0 ? ` Qolgan: ${formatTimer(loginLockRemaining)}` : loginLockUntil && loginLockRemaining <= 0 ? ' Qayta ochildi.' : ''}
                  </span>
                </motion.div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ismi</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Masalan: Jasur"
                      className={FIELD}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Familiyasi</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Masalan: Alimov"
                      className={FIELD}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sinfi</label>
                <div className="relative">
                  <GraduationCap className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    required
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className={`${FIELD} cursor-pointer`}
                  >
                    <option value="">Sinfingizni tanlang</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Individual o‘quvchi kodi</label>
                  <span className="text-[11px] text-slate-400 text-right">Ixtiyoriy (avval berilgan bo‘lsa)</span>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                    placeholder="Masalan: STS-A7K9P2"
                    className={`${FIELD} font-mono uppercase tracking-wider`}
                  />
                </div>
              </div>

              <div className="pt-3">
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={loginLoading}
                  className={`${BTN_PRIMARY} w-full py-4 px-5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60`}
                >
                  <Shine />
                  {loginLoading ? (
                    <span className="relative flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Tekshirilmoqda...
                    </span>
                  ) : (
                    <>
                      <span className="relative">Kirish va testlarni ko‘rish</span>
                      <ArrowRight className="relative w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>

        {/* Easy no-login entry to Khabibullayev posts */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/85 bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] p-5 sm:p-6 text-white shadow-[0_30px_70px_-35px_rgba(30,60,180,.7)] flex flex-wrap items-center justify-between gap-4"
        >
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
          <div className="relative flex items-center gap-4 min-w-0">
            <span className="w-12 h-12 shrink-0 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-xl">
              <Newspaper className="w-6 h-6 text-amber-300" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-200">Kirish talab etilmaydi</p>
              <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">Xabibullayev postlari</h3>
              <p className="text-xs text-blue-100/85 mt-0.5">Yangiliklar, materiallar, video va fayllar ? barcha o?quvchilar uchun ochiq</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPosts}
            className="relative shrink-0 px-5 py-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-900 text-sm font-extrabold shadow-lg flex items-center gap-2 transition-all"
          >
            <span>Postlarni ko?rish</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>

        {/* Clean 3-column academic glass feature strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: Clock,
              title: 'Aniq vaqt boshqaruvi',
              desc: 'Har bir test server vaqti bilan nazorat qilinadi va vaqt tugaganda avtomatik yuboriladi.',
              tone: 'from-sky-500 to-blue-600',
            },
            {
              icon: BookOpen,
              title: '4 xil savol formati',
              desc: 'Bitta javobli, ko‘p javobli, Ha/Yo‘q hamda matnli savollar bilan qulay ishlash.',
              tone: 'from-indigo-500 to-violet-600',
            },
            {
              icon: UserCheck,
              title: 'Shaxsiy identifikatsiya',
              desc: 'Har bir o‘quvchi uchun individual kod orqali xavfsiz kirish va urinishlar nazorati.',
              tone: 'from-violet-500 to-fuchsia-600',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + idx * 0.08, duration: 0.4 }}
                whileHover={{ y: -4 }}
                className={`${CARD_SOFT} group overflow-hidden p-5 flex items-start gap-4 transition-shadow duration-300 hover:shadow-[0_30px_60px_-26px_rgba(35,70,150,.45)]`}
              >
                <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-sky-300/30 to-violet-300/30 blur-2xl transition-opacity group-hover:opacity-100 opacity-60" />
                <div
                  className={`relative w-11 h-11 rounded-2xl bg-gradient-to-br ${item.tone} text-white flex items-center justify-center shrink-0 shadow-[0_12px_24px_-10px_rgba(60,80,220,.65),inset_0_1px_0_rgba(255,255,255,.35)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="relative">
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  // =============================================
  // VIEW 2A: TERMINATED FOR SWITCHING WINDOW / TAB
  // =============================================
  if (session && submittingState === 'terminated') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className={`${CARD} overflow-hidden !border-rose-200/80 p-8 sm:p-11 text-center space-y-6`}
        >
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-rose-400 via-red-500 to-orange-400" />
          <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-rose-400/25 blur-3xl" />

          <div className="relative mx-auto h-20 w-20">
            <motion.span
              aria-hidden
              animate={{ scale: [1, 1.6], opacity: [0.5, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-3xl bg-rose-400"
            />
            <motion.div
              initial={{ scale: 0.4, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18 }}
              className="relative flex h-full w-full items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-[0_20px_40px_-12px_rgba(225,29,72,.6),inset_0_1px_0_rgba(255,255,255,.35)]"
            >
              <ShieldAlert className="w-10 h-10" />
            </motion.div>
          </div>
          <div className="relative">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-rose-700">Testdan chiqarildingiz!</h2>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              Test davomida boshqa oyna yoki brauzer tabiga o‘tganingiz uchun tizim sizni testdan avtomatik chiqardi va bu holat o‘qituvchi panelida qizil belgi bilan qayd etildi.
            </p>
            {terminatedReason && (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                {terminatedReason}
              </p>
            )}
          </div>
          <div className="relative pt-2">
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => {
                setSession(null);
                setSubmittingState('idle');
                setTerminatedReason('');
                fetchTests(false);
              }}
              className={`${BTN_PRIMARY} px-7 py-3.5 rounded-2xl text-sm font-bold`}
            >
              <Shine />
              <span className="relative">Bosh sahifaga qaytish</span>
            </motion.button>
          </div>
        </motion.div>
      </div>
    );
  }

  // =============================================
  // VIEW 2B: TEST COMPLETION / SAVING SCREEN
  // =============================================
  if (session && (submittingState === 'saving' || submittingState === 'done')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className={`${CARD} overflow-hidden p-8 sm:p-11 text-center`}
        >
          {submittingState === 'saving' ? (
            <div className="relative space-y-6 py-6">
              <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-sky-400/25 blur-3xl" />
              <div className="relative mx-auto h-24 w-24">
                <motion.div
                  aria-hidden
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-[3px] border-transparent border-r-violet-500 border-t-sky-500"
                />
                <motion.div
                  aria-hidden
                  animate={{ rotate: -360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-3 rounded-full border-2 border-dashed border-indigo-300"
                />
                <div className="absolute inset-6 flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#10204a] via-[#2858c8] to-[#6a5cff] shadow-[0_14px_30px_-10px_rgba(49,89,217,.8),inset_0_1px_0_rgba(255,255,255,.3)]">
                  <div className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                </div>
              </div>
              <div className="relative">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">Javoblaringiz saqlanmoqda...</h2>
                <p className="mt-2 text-sm text-slate-500">Iltimos, sahifani yopmang.</p>
              </div>
              <div className="relative mx-auto h-1.5 w-44 overflow-hidden rounded-full bg-slate-200/80">
                <motion.div
                  animate={{ x: ['-110%', '210%'] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500"
                />
              </div>
            </div>
          ) : (
            <div className="relative space-y-6 py-4">
              <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-11 h-1.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400" />
              <div aria-hidden className="pointer-events-none absolute -top-16 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-emerald-400/25 blur-3xl" />
              <div className="relative mx-auto h-20 w-20">
                <motion.span
                  aria-hidden
                  animate={{ scale: [1, 1.7], opacity: [0.45, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-3xl bg-emerald-400"
                />
                <motion.div
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className="relative flex h-full w-full items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-[0_20px_40px_-12px_rgba(16,185,129,.65),inset_0_1px_0_rgba(255,255,255,.4)]"
                >
                  <CheckCircle2 className="w-10 h-10" />
                </motion.div>
              </div>
              <div className="relative">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Test muvaffaqiyatli yakunlandi!</h2>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Barcha javoblaringiz tizimga xavfsiz tarzda yuborildi. Natijalar o‘qituvchi tomonidan ko‘rib chiqiladi.
                </p>
              </div>
              <div className="relative pt-2 flex flex-wrap items-center justify-center gap-3">
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setRewardResult(rewardResult || { grade: '5', percentage: 100 })}
                  className="px-7 py-3.5 rounded-2xl text-sm font-bold bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-900 shadow-[0_14px_30px_-12px_rgba(251,146,60,.7)] flex items-center gap-2"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>O?yin bilan nishonlash</span>
                </motion.button>
                <motion.button
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => {
                    setSession(null);
                    setSubmittingState('idle');
                    onStudentLogout();
                  }}
                  className={`${BTN_PRIMARY} px-7 py-3.5 rounded-2xl text-sm font-bold`}
                >
                  <Shine />
                  <span className="relative">Bosh sahifaga qaytish</span>
                </motion.button>
              </div>
            </div>
          )}
        </motion.div>
        {rewardResult ? (
          <RewardGame
            grade={rewardResult.grade}
            percentage={rewardResult.percentage}
            onClose={() => setRewardResult(null)}
          />
        ) : null}
      </div>
    );
  }

  // =============================================
  // VIEW 3: TEST START COUNTDOWN OVERLAY
  // =============================================
  if (countdownTest) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className={`${CARD} overflow-hidden rounded-[2.25rem] p-10 text-center space-y-5`}
        >
          <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-60 w-60 -translate-x-1/2 rounded-full bg-indigo-400/25 blur-3xl" />
          <span className="relative inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50/90 px-3.5 py-1.5 text-xs font-bold text-sky-700">
            <BookOpen className="w-3.5 h-3.5" />
            {countdownTest.subjectName}
          </span>
          <h2 className="relative text-2xl font-extrabold tracking-tight text-slate-900">{countdownTest.title}</h2>
          <div className="relative py-6">
            <div className="relative mx-auto h-32 w-32">
              <motion.div
                aria-hidden
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border-2 border-dashed border-indigo-300/80"
              />
              <motion.div
                aria-hidden
                key={`pulse-${countdownVal}`}
                initial={{ scale: 0.8, opacity: 0.6 }}
                animate={{ scale: 1.5, opacity: 0 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                className="absolute inset-4 rounded-full bg-gradient-to-tr from-sky-400 to-violet-500"
              />
              <AnimatePresence mode="wait">
                <motion.div
                  key={countdownVal}
                  initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 1.3, opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="absolute inset-4 flex items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-[#0f1d4a] via-[#2858c8] to-[#6a5cff] text-white text-5xl font-extrabold font-mono tabular-nums shadow-[0_24px_50px_-14px_rgba(49,89,217,.8),inset_0_1px_0_rgba(255,255,255,.3)]"
                >
                  {countdownVal > 0 ? countdownVal : '1'}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <p className="relative text-sm text-slate-600 leading-relaxed">
            Test boshlanmoqda! Test vaqtida boshqa oyna yoki tabga o‘tmang.
          </p>
        </motion.div>
      </div>
    );
  }

  // =============================================
  // VIEW 4: ACTIVE TEST TAKING SCREEN
  // =============================================
  if (session) {
    const questions = session.questions;
    if (!questions.length) {
      return (
        <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
          Test savollari topilmadi.
        </div>
      );
    }
    const currentQ = questions[currentIdx] || questions[0];
    const currentDraft = session.answers[currentQ.id] || {
      selectedOptionIds: [],
      textAnswer: '',
      isFlagged: false,
    };

    const answeredCount = questions.filter((q) => isQuestionAnswered(q, session.answers[q.id])).length;
    const flaggedCount = questions.filter((q) => session.answers[q.id]?.isFlagged).length;
    const unansweredCount = questions.length - answeredCount;
    const isUrgentTime = secondsLeft <= 120;
    const progressPct = Math.round((answeredCount / Math.max(1, questions.length)) * 100);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Sticky Top Frosted Glass Timer Bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`${CARD} sticky top-3 z-30 mb-6 overflow-hidden !rounded-3xl`}
        >
          <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-[0_12px_24px_-10px_rgba(60,80,220,.7),inset_0_1px_0_rgba(255,255,255,.35)]">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-bold text-sky-700">{session.test.subjectName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Savol {currentIdx + 1} / {questions.length}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">{session.test.title}</h2>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                className={`px-4 py-2.5 rounded-2xl border flex items-center gap-2 font-mono text-sm font-bold tabular-nums ${
                  isUrgentTime
                    ? 'bg-gradient-to-r from-rose-500 to-red-500 border-rose-400 text-white shadow-[0_12px_26px_-10px_rgba(225,29,72,.7)] animate-pulse'
                    : 'bg-white/90 border-white text-slate-900 shadow-[0_10px_22px_-14px_rgba(30,50,130,.5)]'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>

              <motion.button
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => setConfirmFinishOpen(true)}
                className={`${BTN_PRIMARY} px-4 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap`}
              >
                <Shine />
                <span className="relative">Testni yakunlash</span>
              </motion.button>
            </div>
          </div>
          <div className="h-1.5 w-full bg-slate-200/60">
            <motion.div
              className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 shadow-[0_0_12px_rgba(99,102,241,.6)]"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </motion.div>

        {/* Strict Proctor Notice */}
        <div className="mb-6 px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-50/95 to-indigo-50/95 border border-sky-200/80 text-xs text-sky-900 flex items-center gap-3 shadow-[0_12px_26px_-20px_rgba(30,80,180,.5)]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/90 text-sky-700 shadow-sm">
            <ShieldAlert className="w-4 h-4" />
          </span>
          <span className="leading-relaxed">
            Nazorat qoidasi: test davomida boshqa oyna yoki tabga o‘tsangiz, test avtomatik to‘xtatiladi va siz testdan chiqarilasiz.
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Workspace with smooth slide transitions */}
          <div className={`${CARD} lg:col-span-8 overflow-hidden p-6 sm:p-9`}>
            <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-sky-300/25 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200/70">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 px-3 py-1.5 font-bold text-white tabular-nums shadow-sm">
                  {currentIdx + 1}-savol
                </span>
                <span className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 font-medium text-slate-600">
                  {currentQ.questionType === 'single_choice'
                    ? 'Bitta to‘g‘ri javob'
                    : currentQ.questionType === 'multiple_choice'
                    ? 'Bir nechta to‘g‘ri javob'
                    : currentQ.questionType === 'true_false'
                    ? 'Ha yoki yo‘q'
                    : 'Matnli javob'}
                </span>
                <span className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 font-semibold text-amber-800 tabular-nums">
                  {currentQ.points} ball
                </span>
              </div>

              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => updateAnswer(currentQ.id, { isFlagged: !currentDraft.isFlagged })}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all whitespace-nowrap ${
                  currentDraft.isFlagged
                    ? 'bg-gradient-to-r from-amber-100 to-orange-100 border-amber-300 text-amber-900 shadow-[0_10px_22px_-12px_rgba(245,158,11,.7)]'
                    : 'bg-white/80 border-white text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                <Flag className={`w-3.5 h-3.5 ${currentDraft.isFlagged ? 'fill-amber-400' : ''}`} />
                <span>{currentDraft.isFlagged ? 'Belgilangan' : 'Savolni belgilash'}</span>
              </motion.button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentQ.id}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative py-7"
              >
                <h3 className="text-lg sm:text-[1.4rem] font-bold text-slate-900 leading-relaxed whitespace-pre-wrap tracking-tight">
                  {currentQ.questionText}
                </h3>
                {currentQ.image ? (
                  <div className="mt-5">
                    <img src={resolveUrl(currentQ.image)} alt="Savol rasmi" className="max-h-80 w-auto max-w-full rounded-2xl border border-slate-200 bg-white object-contain shadow-sm" />
                  </div>
                ) : null}

                <div className="mt-7 space-y-3">
                  {currentQ.questionType === 'single_choice' &&
                    currentQ.options.map((opt, idx) => {
                      const checked = currentDraft.selectedOptionIds.includes(opt.id);
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <motion.button
                          key={opt.id}
                          whileHover={{ x: 4 }}
                          whileTap={{ scale: 0.99 }}
                          type="button"
                          onClick={() => updateAnswer(currentQ.id, { selectedOptionIds: [opt.id] })}
                          className={`group relative w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 ${
                            checked
                              ? 'bg-gradient-to-r from-[#0f1d4a] via-[#1d3a8a] to-[#2d5fd0] border-transparent text-white shadow-[0_18px_36px_-16px_rgba(40,83,190,.8),inset_0_1px_0_rgba(255,255,255,.2)]'
                              : 'bg-white/80 border-slate-200/80 text-slate-800 hover:border-sky-300 hover:bg-white hover:shadow-[0_14px_28px_-18px_rgba(30,80,200,.5)]'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl text-sm font-extrabold flex items-center justify-center shrink-0 transition-all ${
                              checked
                                ? 'bg-white/20 text-white ring-1 ring-white/40'
                                : 'bg-slate-100 text-slate-600 group-hover:bg-sky-100 group-hover:text-sky-700'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="flex-1 text-sm sm:text-base font-medium">{opt.optionText}</span>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${
                              checked ? 'bg-emerald-400 text-white scale-100' : 'scale-75 opacity-0'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          </span>
                        </motion.button>
                      );
                    })}

                  {currentQ.questionType === 'multiple_choice' &&
                    currentQ.options.map((opt, idx) => {
                      const checked = currentDraft.selectedOptionIds.includes(opt.id);
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <motion.button
                          key={opt.id}
                          whileHover={{ x: 4 }}
                          whileTap={{ scale: 0.99 }}
                          type="button"
                          onClick={() => {
                            const nextIds = checked
                              ? currentDraft.selectedOptionIds.filter((id) => id !== opt.id)
                              : [...currentDraft.selectedOptionIds, opt.id];
                            updateAnswer(currentQ.id, { selectedOptionIds: nextIds });
                          }}
                          className={`group relative w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 ${
                            checked
                              ? 'bg-gradient-to-r from-indigo-50 to-violet-50 border-indigo-400 text-slate-900 shadow-[0_16px_32px_-18px_rgba(99,102,241,.7)]'
                              : 'bg-white/80 border-slate-200/80 text-slate-800 hover:border-indigo-300 hover:bg-white hover:shadow-[0_14px_28px_-18px_rgba(99,102,241,.5)]'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg text-xs font-extrabold flex items-center justify-center border-2 shrink-0 transition-all ${
                              checked
                                ? 'bg-gradient-to-br from-indigo-500 to-violet-600 border-transparent text-white shadow-[0_8px_16px_-6px_rgba(99,102,241,.8)]'
                                : 'bg-white border-slate-300 text-slate-500 group-hover:border-indigo-300'
                            }`}
                          >
                            {checked ? <Check className="w-4 h-4" strokeWidth={3} /> : letter}
                          </span>
                          <span className="flex-1 text-sm sm:text-base font-medium">{opt.optionText}</span>
                        </motion.button>
                      );
                    })}

                  {currentQ.questionType === 'true_false' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { key: 'ha', label: 'Ha' },
                        { key: 'yoq', label: 'Yo‘q' },
                      ].map((choice) => {
                        const active = currentDraft.textAnswer === choice.key;
                        return (
                          <motion.button
                            key={choice.key}
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() => updateAnswer(currentQ.id, { textAnswer: choice.key })}
                            className={`p-6 rounded-2xl border text-center text-lg font-extrabold transition-all ${
                              active
                                ? 'bg-gradient-to-br from-[#0f1d4a] via-[#1d3a8a] to-[#2d5fd0] border-transparent text-white shadow-[0_20px_40px_-16px_rgba(40,83,190,.85),inset_0_1px_0_rgba(255,255,255,.2)]'
                                : 'bg-white/80 border-slate-200/80 text-slate-800 hover:border-sky-300 hover:bg-white hover:shadow-[0_14px_28px_-18px_rgba(30,80,200,.5)]'
                            }`}
                          >
                            {choice.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  )}

                  {currentQ.questionType === 'text' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-2">
                        Javobingizni yozing
                      </label>
                      <input
                        type="text"
                        value={currentDraft.textAnswer}
                        onChange={(e) => updateAnswer(currentQ.id, { textAnswer: e.target.value })}
                        placeholder="Javob matnini kiriting..."
                        className="w-full px-5 py-4 text-base bg-white/85 border border-slate-200/80 rounded-2xl shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-500/15"
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="relative pt-5 border-t border-slate-200/70 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className={`${BTN_GHOST} px-4 py-3 rounded-2xl text-sm font-semibold disabled:opacity-40 disabled:hover:bg-white/80 flex items-center gap-1.5 whitespace-nowrap`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Oldingi savol</span>
              </button>

              {currentIdx < questions.length - 1 ? (
                <motion.button
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className={`${BTN_PRIMARY} px-5 py-3 rounded-2xl text-sm font-bold flex items-center gap-1.5 whitespace-nowrap`}
                >
                  <Shine />
                  <span className="relative">Keyingi savol</span>
                  <ChevronRight className="relative w-4 h-4" />
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setConfirmFinishOpen(true)}
                  className="relative overflow-hidden px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500 text-white text-sm font-bold shadow-[0_16px_32px_-12px_rgba(16,185,129,.7),inset_0_1px_0_rgba(255,255,255,.3)] transition-all whitespace-nowrap"
                >
                  <Shine />
                  <span className="relative">Testni yakunlash</span>
                </motion.button>
              )}
            </div>
          </div>

          {/* Question Navigator Sidebar */}
          <div className={`${CARD} lg:col-span-4 overflow-hidden p-6 space-y-5 lg:sticky lg:top-28`}>
            <div aria-hidden className="pointer-events-none absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-violet-300/25 blur-3xl" />
            <div className="relative flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0">
                <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-200/80" />
                  <motion.circle
                    cx="18"
                    cy="18"
                    r="15.5"
                    fill="none"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    className="stroke-indigo-500"
                    strokeDasharray={97.4}
                    initial={false}
                    animate={{ strokeDashoffset: 97.4 - (97.4 * progressPct) / 100 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-slate-900 tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Savollar xaritasi</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Javob berilgan: <strong className="text-slate-900 tabular-nums">{answeredCount}</strong> · Javobsiz:{' '}
                  <strong className="text-slate-900 tabular-nums">{unansweredCount}</strong> · Belgilangan:{' '}
                  <strong className="text-amber-700 tabular-nums">{flaggedCount}</strong>
                </p>
              </div>
            </div>

            <div className="relative grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const draft = session.answers[q.id];
                const answered = isQuestionAnswered(q, draft);
                const flagged = Boolean(draft?.isFlagged);
                const isCurrent = idx === currentIdx;

                let btnClass = 'bg-white/85 border-slate-200/80 text-slate-700 hover:border-sky-300 hover:bg-white';
                if (flagged) {
                  btnClass = 'bg-gradient-to-br from-amber-100 to-orange-100 border-amber-400 text-amber-900';
                } else if (answered) {
                  btnClass = 'bg-gradient-to-br from-[#0f1d4a] to-[#2d5fd0] border-transparent text-white shadow-[0_10px_20px_-10px_rgba(40,83,190,.8)]';
                }

                return (
                  <motion.button
                    key={q.id}
                    whileHover={{ scale: 1.08, y: -1 }}
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-11 rounded-xl border text-xs font-bold tabular-nums transition-all ${btnClass} ${
                      isCurrent ? 'ring-2 ring-sky-500 ring-offset-2 ring-offset-white' : ''
                    }`}
                  >
                    {idx + 1}
                  </motion.button>
                );
              })}
            </div>

            <div className="relative pt-4 border-t border-slate-200/70 space-y-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-md bg-gradient-to-br from-[#0f1d4a] to-[#2d5fd0] inline-block" />
                <span>Javob berilgan savol</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-md bg-amber-100 border border-amber-400 inline-block" />
                <span>Belgilab qo‘yilgan savol</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-md bg-white border border-slate-300 inline-block" />
                <span>Javobsiz savol</span>
              </div>
            </div>
          </div>
        </div>

        <ConfirmModal
          open={confirmFinishOpen}
          title="Testni yakunlaysizmi?"
          message={`Siz ${questions.length} ta savoldan ${answeredCount} tasiga javob berdingiz.${
            unansweredCount > 0 ? ` Hali ${unansweredCount} ta javobsiz savol mavjud.` : ''
          } Yakunlangandan so‘ng javoblarni o‘zgartirib bo‘lmaydi.`}
          confirmLabel="Ha, yakunlash"
          cancelLabel="Testga qaytish"
          onConfirm={() => submitAttempt(false)}
          onCancel={() => setConfirmFinishOpen(false)}
        />
      </div>
    );
  }

  // =============================================
  // VIEW 5: STUDENT TESTS LIST VIEW
  // =============================================
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Student Profile Strip */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0b1536] via-[#14307f] to-[#3b5fe0] p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4 text-white shadow-[0_35px_80px_-35px_rgba(30,60,180,.8)]"
      >
        <div aria-hidden className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-sky-300/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-violet-400/30 blur-3xl" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-50 [background-image:linear-gradient(to_right,rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:38px_38px] [mask-image:linear-gradient(to_right,transparent,black_60%)]"
        />
        <div className="relative flex items-center gap-4">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/30 backdrop-blur-xl text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,.3)]">
              <UserCheck className="w-6 h-6 text-sky-200" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#14307f] bg-emerald-400">
              <ShieldCheck className="h-2.5 w-2.5 text-white" />
            </span>
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{student.fullName}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs mt-1.5">
              <span className="rounded-lg bg-white/15 border border-white/20 px-2.5 py-1 text-sky-100 backdrop-blur-md">
                Sinf: {student.className}
              </span>
              <span className="rounded-lg bg-white/15 border border-white/20 px-2.5 py-1 font-mono text-white backdrop-blur-md">
                Kod: {student.studentCode}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onStudentLogout}
          className="relative px-4 py-2.5 rounded-2xl bg-white/15 border border-white/30 text-sm font-semibold text-white backdrop-blur-xl hover:bg-white/25 flex items-center gap-2 transition-all whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,.25)]"
        >
          <LogOut className="w-4 h-4" />
          <span>Chiqish</span>
        </button>
      </motion.div>

      {testsError && (
        <div className="p-4 rounded-2xl bg-rose-50/95 border border-rose-200 text-sm text-rose-700 flex items-center gap-2.5 shadow-[0_12px_26px_-18px_rgba(244,63,94,.5)]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{testsError}</span>
        </div>
      )}

      {testsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`${CARD_SOFT} overflow-hidden p-6 space-y-4`}>
              <motion.span
                aria-hidden
                animate={{ x: ['-120%', '260%'] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent"
              />
              <div className="h-4 bg-slate-200/80 rounded-full w-1/3" />
              <div className="h-6 bg-slate-200/80 rounded-full w-3/4" />
              <div className="h-4 bg-slate-100 rounded-full w-1/2" />
              <div className="h-11 bg-slate-100 rounded-2xl w-full mt-4" />
            </div>
          ))}
        </div>
      ) : tests.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`${CARD} overflow-hidden p-12 sm:p-16 text-center space-y-4`}
        >
          <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-sky-300/30 blur-3xl" />
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
            className="relative w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-sky-100 to-indigo-100 border border-white text-indigo-600 flex items-center justify-center shadow-[0_18px_36px_-16px_rgba(60,80,220,.5),inset_0_1px_0_rgba(255,255,255,.9)]"
          >
            <BookOpen className="w-7 h-7" />
          </motion.div>
          <h3 className="relative text-xl font-extrabold tracking-tight text-slate-900">
            Hozircha sizning sinfingiz uchun faol test mavjud emas
          </h3>
          <p className="relative text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            O‘qituvchingiz testni faollashtirganda bu yerda avtomatik ko‘rinadi.
          </p>
          <button
            type="button"
            onClick={() => fetchTests(false)}
            className={`${BTN_GHOST} relative mt-2 px-5 py-2.5 rounded-2xl text-sm font-semibold`}
          >
            Yangilash
          </button>
        </motion.div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
              {student.className} sinfi uchun testlar{' '}
              <span className="ml-1 rounded-lg bg-indigo-100 px-2 py-0.5 text-sm font-bold text-indigo-700 tabular-nums">
                {tests.length}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => fetchTests(false)}
              className="rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2 text-xs font-bold text-sky-700 hover:bg-sky-100 hover:text-sky-900 transition-all"
            >
              Ro‘yxatni yangilash
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {tests.map((test, idx) => {
              const isCompleted = test.completedAttempts >= test.maxAttempts && !test.inProgressAttemptId;
              const statusLabel = test.inProgressAttemptId
                ? 'Davom etmoqda'
                : isCompleted
                ? 'Topshirilgan'
                : test.availability === 'upcoming'
                ? 'Rejalashtirilgan'
                : test.availability === 'expired'
                ? 'Muddati tugagan'
                : 'Faol';

              const badgeClass = test.inProgressAttemptId
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : isCompleted
                ? 'bg-slate-100 border-slate-200 text-slate-600'
                : test.availability === 'upcoming'
                ? 'bg-violet-50 border-violet-200 text-violet-700'
                : test.availability === 'expired'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700';
              const dotClass = test.inProgressAttemptId
                ? 'bg-amber-500'
                : isCompleted
                ? 'bg-slate-400'
                : test.availability === 'upcoming'
                ? 'bg-violet-500'
                : test.availability === 'expired'
                ? 'bg-rose-500'
                : 'bg-emerald-500';
              const accentClass = test.inProgressAttemptId
                ? 'from-amber-400 to-orange-500'
                : isCompleted
                ? 'from-slate-300 to-slate-400'
                : test.availability === 'upcoming'
                ? 'from-violet-400 to-fuchsia-500'
                : test.availability === 'expired'
                ? 'from-rose-400 to-red-500'
                : 'from-sky-400 via-indigo-500 to-violet-500';

              return (
                <motion.div
                  key={test.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -6 }}
                  className={`${CARD} group overflow-hidden !rounded-[1.75rem] p-6 flex flex-col justify-between gap-6 transition-shadow duration-300 hover:shadow-[0_40px_80px_-34px_rgba(40,70,180,.5),inset_0_1px_0_rgba(255,255,255,.95)]`}
                >
                  <div aria-hidden className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${accentClass}`} />
                  <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br from-sky-300/30 to-violet-300/30 blur-2xl opacity-60 transition-opacity duration-300 group-hover:opacity-100" />

                  <div className="relative space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-100 px-2.5 py-1 font-bold text-sky-700">
                        <BookOpen className="w-3 h-3" />
                        {test.subjectName}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${badgeClass}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                        {statusLabel}
                      </span>
                    </div>
                    <h4 className="text-lg font-extrabold tracking-tight text-slate-900 leading-snug">{test.title}</h4>
                    {test.description && (
                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{test.description}</p>
                    )}
                    <div className="pt-2 space-y-2.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                          <User className="w-3 h-3" />
                        </span>
                        <span>O‘qituvchi: {test.teacherName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="rounded-lg border border-slate-200/80 bg-white/80 px-2.5 py-1 font-medium">
                          {test.questionCount} ta savol
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white/80 px-2.5 py-1 font-medium">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {test.durationMinutes} daqiqa
                        </span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums text-slate-500">
                        <span>Urinishlar: {test.completedAttempts} / {test.maxAttempts}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                          <span
                            className="block h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500"
                            style={{
                              width: `${Math.min(100, Math.round((test.completedAttempts / Math.max(1, test.maxAttempts)) * 100))}%`,
                            }}
                          />
                        </span>
                      </div>
                    </div>
                  </div>

                  <motion.button
                    whileHover={test.canStart ? { y: -1.5 } : undefined}
                    whileTap={test.canStart ? { scale: 0.98 } : undefined}
                    type="button"
                    disabled={!test.canStart}
                    onClick={() => {
                      setCountdownTest(test);
                      setCountdownVal(3);
                    }}
                    className={`relative overflow-hidden w-full py-3 px-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                      test.canStart
                        ? 'bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#4b7cf0] text-white shadow-[0_14px_30px_-12px_rgba(40,83,190,.7),inset_0_1px_0_rgba(255,255,255,.25)]'
                        : 'bg-slate-200/70 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {test.canStart && <Shine />}
                    {test.inProgressAttemptId ? (
                      <>
                        <Play className="relative w-4 h-4" />
                        <span className="relative">Davom ettirish</span>
                      </>
                    ) : isCompleted ? (
                      <span className="relative">Topshirilgan</span>
                    ) : test.canStart ? (
                      <>
                        <Play className="relative w-4 h-4" />
                        <span className="relative">Testni boshlash</span>
                      </>
                    ) : (
                      <>
                        <HelpCircle className="relative w-4 h-4" />
                        <span className="relative">{statusLabel}</span>
                      </>
                    )}
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}