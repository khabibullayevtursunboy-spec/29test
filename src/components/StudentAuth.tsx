import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { SchoolClass, StudentUser } from '../types';

interface Props {
  classes: SchoolClass[];
  onSuccess: (user: StudentUser) => void;
  embedded?: boolean;
  mode?: Mode;
}

type Mode = 'login' | 'register' | 'change';

const FIELD =
  'w-full rounded-2xl border border-slate-200/80 bg-white/80 py-3 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-500/15';

function PasswordInput({
  value, onChange, placeholder, label, min,
}: {
  value: string; onChange: (v: string) => void; placeholder: string; label: string; min: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        <span className="text-[11px] text-slate-400">kamida {min} ta belgi</span>
      </div>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={FIELD}
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
          aria-label={show ? 'Yashirish' : 'Ko‘rsatish'}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export function StudentAuth({ classes, onSuccess, embedded = false, mode: initialMode = 'login' }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [usedBackup, setUsedBackup] = useState<string | null>(null);

  // shared
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  // register / change
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [classId, setClassId] = useState('');
  const [backup1, setBackup1] = useState('');
  const [backup2, setBackup2] = useState('');
  // change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => { setError(''); setSuccess(''); }, [mode]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const data = await apiRequest<{ token: string; user: StudentUser; usedPassword?: string }>(
          '/api/auth/student/password-login',
          { method: 'POST', body: JSON.stringify({ login: login.trim(), password }) }
        );
        setAuthToken(data.token);
        setUsedBackup(data.usedPassword && data.usedPassword !== 'main' ? data.usedPassword : null);
        onSuccess(data.user);
      } else if (mode === 'register') {
        const data = await apiRequest<{ token: string; user: StudentUser; studentCode: string }>(
          '/api/auth/student/register',
          {
            method: 'POST',
            body: JSON.stringify({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              classId: Number(classId),
              login: login.trim(),
              password,
              backup1,
              backup2,
            }),
          }
        );
        setAuthToken(data.token);
        onSuccess(data.user);
      } else {
        await apiRequest('/api/student/change-password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword,
            newPassword,
            backup1: backup1 || undefined,
            backup2: backup2 || undefined,
          }),
        });
        setSuccess('Parollar muvaffaqiyatli yangilandi.');
        setCurrentPassword('');
        setNewPassword('');
        setBackup1('');
        setBackup2('');
      }
    } catch (err: any) {
      setError(err?.message || 'Xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  const tabs: Array<{ id: Mode; label: string }> = [
    { id: 'login', label: 'Kirish' },
    { id: 'register', label: 'Ro‘yxatdan o‘tish' },
    { id: 'change', label: 'Parol almashtirish' },
  ];

  return (
    <div className={embedded ? '' : 'relative overflow-hidden rounded-[2.25rem] border border-white/80 bg-white/70 backdrop-blur-2xl shadow-[0_30px_80px_-40px_rgba(30,50,130,.38),inset_0_1px_0_rgba(255,255,255,.95)] p-6 sm:p-9 lg:p-11'}>
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-sky-400/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />

      <div className="relative mb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-emerald-700 mb-4">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Xavfsiz kirish
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-950 via-[#1f3a8a] to-slate-950 bg-clip-text text-transparent">
          {mode === 'register' ? 'Ro‘yxatdan o‘tish' : mode === 'change' ? 'Parolni yangilash' : 'O‘quvchi kabineti'}
        </h2>
        <p className="mt-2 text-sm text-slate-500 leading-relaxed">
          {mode === 'register'
            ? 'Testlarni ishlash uchun hisob yarating: 1 ta asosiy va 2 ta zaxiraviy parol belgilang.'
            : mode === 'change'
            ? 'Asosiy parolni (yoki zaxiraviy parollardan birini) tasdiqlab, yangisini o‘rnating.'
            : 'Login va parolingiz bilan kiring. Asosiy parolni unutsangiz, zaxiraviy parollardan foydalaning.'}
        </p>
      </div>

      <div className="relative flex flex-wrap gap-1 rounded-2xl border border-white/90 bg-white/60 p-1 mb-5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMode(t.id)}
            className={`flex-1 min-w-[100px] px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === t.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="relative space-y-3.5">
        {error ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50/95 border border-rose-200 text-sm text-rose-700">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> <span>{error}</span>
          </div>
        ) : null}
        {success ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50/95 border border-emerald-200 text-sm text-emerald-700">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> <span>{success}</span>
          </div>
        ) : null}
        {usedBackup ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Siz zaxiraviy parol bilan kirdingiz. «Parol almashtirish» orqali yangi asosiy parol o‘rnatishingiz mumkin.</span>
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Login</label>
          <div className="relative">
            <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={login}
              onChange={(e) => setLogin(e.target.value.toLowerCase())}
              placeholder="Masalan: jasur_9a"
              className={FIELD}
              autoComplete="username"
              required
            />
          </div>
          {mode === 'register' ? <p className="mt-1 text-[11px] text-slate-400">Lotin harflari, raqam, _ . - · kamida 3 ta belgi</p> : null}
        </div>

        <AnimatePresence mode="wait">
          {mode === 'register' ? (
            <motion.div key="reg" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3.5 overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ismi</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jasur" className={FIELD} required />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Familiyasi</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Alimov" className={FIELD} required />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sinfi</label>
                <select value={classId} onChange={(e) => setClassId(e.target.value)} className={`${FIELD} cursor-pointer`} required>
                  <option value="">Sinfingizni tanlang</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <PasswordInput value={password} onChange={setPassword} placeholder="Asosiy parol" label="1. Asosiy parol" min={8} />
              <PasswordInput value={backup1} onChange={setBackup1} placeholder="1-zaxiraviy parol" label="2. Birinchi zaxiraviy parol" min={6} />
              <PasswordInput value={backup2} onChange={setBackup2} placeholder="2-zaxiraviy parol" label="3. Ikkinchi zaxiraviy parol" min={6} />
              <div className="rounded-xl bg-sky-50/80 border border-sky-200/70 px-3.5 py-2.5 text-[11px] text-sky-900 leading-relaxed">
                Asosiy parolni unutsangiz, zaxiraviy parollardan biri bilan kira olasiz. Uchala parol bir-biridan farq qilishi shart.
              </div>
            </motion.div>
          ) : mode === 'change' ? (
            <motion.div key="change" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3.5 overflow-hidden">
              <PasswordInput value={currentPassword} onChange={setCurrentPassword} placeholder="Joriy parol" label="Joriy parol (asosiy yoki zaxiraviy)" min={6} />
              <PasswordInput value={newPassword} onChange={setNewPassword} placeholder="Yangi asosiy parol" label="Yangi asosiy parol" min={8} />
              <PasswordInput value={backup1} onChange={setBackup1} placeholder="Ixtiyoriy" label="Yangi 1-zaxiraviy parol (ixtiyoriy)" min={6} />
              <PasswordInput value={backup2} onChange={setBackup2} placeholder="Ixtiyoriy" label="Yangi 2-zaxiraviy parol (ixtiyoriy)" min={6} />
            </motion.div>
          ) : (
            <motion.div key="login" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <PasswordInput value={password} onChange={setPassword} placeholder="Asosiy yoki zaxiraviy parol" label="Parol" min={6} />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.985 }}
          type="submit"
          disabled={loading}
          className="relative overflow-hidden w-full py-4 px-5 mt-1 rounded-2xl bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#4b7cf0] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 shadow-[0_14px_30px_-12px_rgba(40,83,190,.7),inset_0_1px_0_rgba(255,255,255,.25)]"
        >
          <motion.span aria-hidden animate={{ x: ['-130%', '230%'] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.6 }} className="pointer-events-none absolute inset-y-0 left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          {loading ? (
            <span className="relative flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Tekshirilmoqda...
            </span>
          ) : (
            <>
              <span className="relative">{mode === 'register' ? 'Hisob yaratish va kirish' : mode === 'change' ? 'Parollarni saqlash' : 'Kirish va testlarni ko‘rish'}</span>
              <ArrowRight className="relative w-4 h-4" />
            </>
          )}
        </motion.button>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs text-slate-500">
          <KeyRound className="w-3.5 h-3.5 text-sky-600" />
          <button type="button" onClick={() => setMode(mode === 'register' ? 'login' : 'register')} className="font-semibold text-sky-700 hover:text-sky-900">
            {mode === 'register' ? 'Hisobingiz bormi? Kirish' : 'Hisob yo‘qmi? Ro‘yxatdan o‘tish'}
          </button>
        </div>
      </form>
    </div>
  );
}
