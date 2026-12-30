import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, GraduationCap, MessageCircle, Newspaper, BookOpen } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import type { AdminUser, SchoolClass, SessionUser, StudentUser, SubjectItem, TeacherUser } from './types';
import { AdminLoginModal, RoleChoiceModal, TeacherLoginModal } from './components/Modals';
import { StudentPortal } from './components/StudentPortal';
import { TeacherPanel } from './components/TeacherPanel';
import { AdminPanel } from './components/AdminPanel';
import { LoadingScreen } from './components/LoadingScreen';
import { PostsBoard } from './components/PostsBoard';
import { Zeemiko } from './components/Zeemiko';
import { Essays } from './components/Essays';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function App() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [schoolName, setSchoolName] = useState('SCHOOL TEST SYSTEM');
  const [bootLoading, setBootLoading] = useState(true);

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [roleChoiceOpen, setRoleChoiceOpen] = useState(false);
  const [teacherLoginOpen, setTeacherLoginOpen] = useState(false);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState(false);
  const [postsOpen, setPostsOpen] = useState(false);
  const [zeemikoOpen, setZeemikoOpen] = useState(false);
  const [essaysOpen, setEssaysOpen] = useState(false);
  const [installMessage, setInstallMessage] = useState('');

  // Secret 4-click counter on the final letter "y" of "Made in Tursunboy"
  const secretYClicksRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<{
        classes: SchoolClass[];
        subjects: SubjectItem[];
        schoolName: string;
      }>('/api/public/bootstrap');
      setClasses(data.classes);
      setSubjects(data.subjects);
      setSchoolName(data.schoolName);
    } catch (err) {
      console.error('Bootstrap error:', err);
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
    apiRequest<{ user: SessionUser }>('/api/auth/me')
      .then((d) => { if (d?.user) setSessionUser(d.user); })
      .catch(() => setAuthToken(null));
  }, [loadBootstrap]);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setInstallMessage('');
    };
    const onAppInstalled = () => {
      setAppInstalled(true);
      setInstallPrompt(null);
      setInstallMessage('Ilova desktopga qo‘shildi.');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    setAppInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleSecretYClick = () => {
    const now = Date.now();
    if (now - secretYClicksRef.current.lastTs > 2800) {
      secretYClicksRef.current.count = 1;
    } else {
      secretYClicksRef.current.count += 1;
    }
    secretYClicksRef.current.lastTs = now;

    if (secretYClicksRef.current.count >= 4) {
      secretYClicksRef.current.count = 0;
      setRoleChoiceOpen(true);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setSessionUser(null);
  };

  const handleInstallApp = async () => {
    if (appInstalled) {
      setInstallMessage('Ilova allaqachon desktopga qo‘shilgan.');
      return;
    }
    if (!installPrompt) {
      setInstallMessage('Brauzer hali ruxsat bermadi. Manzil qatoridagi “Install app” yoki shu tugmani yana bosib ko‘ring.');
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setAppInstalled(true);
      setInstallMessage('Ilova desktopga yuklanmoqda...');
    }
    setInstallPrompt(null);
  };

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900 overflow-x-hidden">
      {/* Ambient Atmospheric Canvas for Deep Frosted Glassmorphism */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-sky-300/35 blur-3xl animate-float-slow" />
        <div
          className="absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full bg-indigo-300/30 blur-3xl animate-float-slow"
          style={{ animationDelay: '-5s' }}
        />
        <div
          className="absolute -bottom-32 left-1/3 w-[460px] h-[460px] rounded-full bg-violet-300/25 blur-3xl animate-float-slow"
          style={{ animationDelay: '-9s' }}
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/65 backdrop-blur-2xl border-b border-white/80 shadow-[0_6px_28px_-14px_rgba(15,23,42,0.14)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <img
            src="https://pnimkefsxprzvgkjnzfm.supabase.co/storage/v1/object/public/rasmlar_uchun_test_platforma/zeemiko/zeemiko_logo.png"
            alt="ZEEMIKO"
            className="h-9 w-auto object-contain"
          />
          <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap hidden sm:inline">
            ZEEMIKO
          </span>
        </div>

        <div className="hidden md:flex items-center text-xs font-medium text-slate-600 whitespace-nowrap">
          {sessionUser?.role === 'admin'
            ? 'Administrator boshqaruv paneli'
            : sessionUser?.role === 'teacher'
            ? 'O‘qituvchi ish maydoni'
            : sessionUser?.role === 'student'
            ? `${sessionUser.className} · ${sessionUser.fullName}`
            : schoolName}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            type="button"
            onClick={() => setZeemikoOpen(true)}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-500 via-indigo-500 to-rose-500 text-white text-xs font-bold shadow-[0_12px_24px_-12px_rgba(139,92,246,.6)] hover:brightness-110 flex items-center gap-2"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>ZEEMIKO</span>
          </motion.button>
          <motion.button
            type="button"
            onClick={() => setEssaysOpen(true)}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-900 text-xs font-extrabold shadow-[0_12px_24px_-12px_rgba(251,146,60,.6)] hover:brightness-105 flex items-center gap-2"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Esse almashish</span>
            <span className="sm:hidden">Esse</span>
          </motion.button>
          <motion.button
            type="button"
            onClick={() => setPostsOpen(true)}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="px-3.5 py-2 rounded-xl bg-white/80 border border-white/90 text-slate-800 text-xs font-bold shadow-[0_8px_20px_-14px_rgba(15,23,42,.4)] hover:bg-white flex items-center gap-2"
          >
            <Newspaper className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Xabibullayev postlari</span>
            <span className="sm:hidden">Postlar</span>
          </motion.button>
          <motion.button
            type="button"
            onClick={handleInstallApp}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 text-white text-xs font-bold shadow-[0_12px_24px_-12px_rgba(79,70,229,.55)] hover:brightness-110 flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{appInstalled ? 'Ochish' : 'Ilovani yuklash'}</span>
            <span className="sm:hidden">{appInstalled ? 'Ochish' : 'Yuklash'}</span>
          </motion.button>
          {sessionUser ? (
            <span className="text-xs font-semibold text-slate-700 px-3 py-1.5 rounded-xl bg-white/70 border border-white/90 whitespace-nowrap shadow-xs">
              {sessionUser.role === 'admin'
                ? 'Administrator'
                : sessionUser.role === 'teacher'
                ? 'O‘qituvchi'
                : 'O‘quvchi'}
            </span>
          ) : (
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap hidden sm:inline">
              Onlayn test platformasi
            </span>
          )}
        </div>
      </header>

      {installMessage && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mx-4 mt-3 rounded-2xl border border-indigo-100 bg-white/90 px-4 py-3 text-sm font-medium text-slate-700 shadow-sm">
          {installMessage}
        </motion.div>
      )}

      {/* Main Content */}
      <div className="flex-1">
        {bootLoading ? (
          <LoadingScreen label="Platformani yuklash" />
        ) : zeemikoOpen ? (
          <Zeemiko user={sessionUser} classes={classes} onBack={() => setZeemikoOpen(false)} onLogin={(u) => setSessionUser(u)} />
        ) : essaysOpen ? (
          <Essays user={sessionUser} classes={classes} onBack={() => setEssaysOpen(false)} onLogin={(u) => setSessionUser(u)} />
        ) : postsOpen ? (
          <PostsBoard onBack={() => setPostsOpen(false)} schoolName={schoolName} />
        ) : (
          <AnimatePresence mode="wait">
            {sessionUser?.role === 'teacher' ? (
              <motion.div
                key="teacher-panel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <TeacherPanel
                  user={sessionUser}
                  onLogout={handleLogout}
                  onProfileUpdate={(patch) =>
                    setSessionUser((prev) =>
                      prev && prev.role === 'teacher' ? { ...prev, ...patch } : prev
                    )
                  }
                />
              </motion.div>
            ) : sessionUser?.role === 'admin' ? (
              <motion.div
                key="admin-panel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <AdminPanel onLogout={handleLogout} onBootstrapRefresh={loadBootstrap} />
              </motion.div>
            ) : (
              <motion.div
                key="student-portal"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <StudentPortal
                  classes={classes}
                  schoolName={schoolName}
                  student={sessionUser?.role === 'student' ? sessionUser : null}
                  onStudentLogin={(st: StudentUser) => setSessionUser(st)}
                  onStudentLogout={handleLogout}
                  onOpenPosts={() => setPostsOpen(true)}
                  onOpenZeemiko={() => setZeemikoOpen(true)}
                  onOpenEssays={() => setEssaysOpen(true)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Discreet footer where only the final letter "y" triggers the 4-click role menu */}
      {!sessionUser && (
        <footer className="py-4 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <span className="text-[11px] text-slate-400/90 select-none">
            Made in Tursunbo
            <span onClick={handleSecretYClick} className="cursor-default select-none">
              y
            </span>
          </span>
          <span className="text-[11px] text-slate-400/90 select-none">SCHOOL TEST SYSTEM</span>
        </footer>
      )}

      <RoleChoiceModal
        open={roleChoiceOpen}
        onClose={() => setRoleChoiceOpen(false)}
        onSelectTeacher={() => setTeacherLoginOpen(true)}
        onSelectAdmin={() => setAdminLoginOpen(true)}
      />

      <TeacherLoginModal
        open={teacherLoginOpen}
        classes={classes}
        subjects={subjects}
        onClose={() => setTeacherLoginOpen(false)}
        onSuccess={(user: TeacherUser) => setSessionUser(user)}
      />

      <AdminLoginModal
        open={adminLoginOpen}
        onClose={() => setAdminLoginOpen(false)}
        onSuccess={(user: AdminUser) => setSessionUser(user)}
      />
    </div>
  );
}
