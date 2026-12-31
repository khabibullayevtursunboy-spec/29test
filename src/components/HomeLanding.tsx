import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  Gamepad2,
  MessageCircle,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { StudentAuth } from './StudentAuth';
import type { SchoolClass, StudentUser } from '../types';

const LOGO_URL = 'https://pnimkefsxprzvgkjnzfm.supabase.co/storage/v1/object/public/rasmlar_uchun_test_platforma/zeemiko/zeemiko_logo.png';

export function HomeLanding({
  classes,
  schoolName,
  onLogin,
  onOpenPosts,
  onOpenZeemiko,
  onOpenEssays,
}: {
  classes: SchoolClass[];
  schoolName: string;
  onLogin: (u: StudentUser) => void;
  onOpenPosts: () => void;
  onOpenZeemiko: () => void;
  onOpenEssays: () => void;
}) {
  const features = [
    { icon: Zap, title: 'Tezkor testlar', desc: 'Sinfingizga biriktirilgan testlarga bir zumda kirish va avtomatik saqlash.', from: 'from-sky-400', to: 'to-blue-600' },
    { icon: ShieldCheck, title: 'Xolis nazorat', desc: 'Server vaqti va qat’iy rejim bilan adolatli baholash.', from: 'from-indigo-400', to: 'to-violet-600' },
    { icon: Gamepad2, title: 'Mukofot o‘yini', desc: 'Test tugagach qiziqarli «Yulduzlar Shohligi» bilan dam oling.', from: 'from-violet-400', to: 'to-fuchsia-600' },
    { icon: FileText, title: 'Word dan test', desc: 'O‘qituvchi .doc/.docx faylni bir bosishda elektron testga aylantiradi.', from: 'from-amber-400', to: 'to-orange-600' },
  ];

  const hubs = [
    { icon: MessageCircle, title: 'ZEEMIKO', desc: 'O‘quvchi va ustozlar bilan suhbat, post, profil va obunalar', action: onOpenZeemiko, cls: 'from-violet-600 via-indigo-600 to-sky-600' },
    { icon: BookOpen, title: 'Esse almashish', desc: 'Esseni matn yoki daftardan rasm qilib yuboring, fikr almashing', action: onOpenEssays, cls: 'from-amber-400 via-orange-500 to-rose-500' },
    { icon: Newspaper, title: 'Xabibullayev postlari', desc: 'Yangiliklar, e’lonlar va materiallar — kirishsiz ochiq', action: onOpenPosts, cls: 'from-emerald-500 via-teal-500 to-sky-500' },
  ];

  return (
    <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10 overflow-hidden">
      {/* Liquid ambient blobs */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-gradient-to-br from-violet-400/30 to-sky-400/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute top-1/3 -right-28 h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-rose-400/20 to-amber-300/20 blur-3xl" />

      {/* Hero split */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left brand panel */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 relative isolate overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#0b1230] via-[#1a2468] to-[#432a94] p-7 sm:p-10 lg:p-12 text-white shadow-[0_45px_120px_-40px_rgba(30,35,120,.75)] flex flex-col justify-between min-h-[480px]"
        >
          <div aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gradient-to-br from-sky-400/30 to-violet-400/30 blur-3xl" />
          <div aria-hidden className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-gradient-to-tr from-rose-400/25 to-amber-400/20 blur-3xl" />
          <div aria-hidden className="absolute inset-0 opacity-50 [background-image:linear-gradient(to_right,rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,.05)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_70%_25%,black_10%,transparent_70%)]" />
          <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 70, repeat: Infinity, ease: 'linear' }} className="absolute -right-28 top-12 w-72 h-72 rounded-full border border-dashed border-white/15">
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_22px_6px_rgba(252,211,77,.7)]" />
          </motion.div>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-sky-100">
              <GraduationCap className="w-3.5 h-3.5" /> {schoolName}
            </span>
            <span className="text-[11px] font-medium text-slate-200 bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-1.5 rounded-full">
              5–11-sinflar
            </span>
          </div>

          <div className="relative z-10 my-8 flex justify-center">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 180, damping: 18, delay: 0.15 }}
              className="relative"
            >
              <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-violet-500/40 to-rose-500/30 blur-2xl" />
              <img src={LOGO_URL} alt="ZEEMIKO" className="relative h-36 sm:h-44 w-auto object-contain drop-shadow-[0_20px_45px_rgba(0,0,0,.45)]" />
            </motion.div>
          </div>

          <div className="relative z-10 space-y-5">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.18em] text-amber-300">
                <Sparkles className="w-3.5 h-3.5" /> Zamonaviy maktab platformasi
              </span>
              <h1 className="text-3xl sm:text-[2.3rem] font-extrabold tracking-tight leading-[1.12]" style={{ textWrap: 'balance' }}>
                Bilim, ijod va muloqot <span className="bg-gradient-to-r from-sky-300 via-violet-300 to-amber-300 bg-clip-text text-transparent">bir joyda</span>
              </h1>
              <p className="text-sm text-slate-200/90 leading-relaxed max-w-lg">
                Test ishlash, esse almashish, ZEEMIKO ijtimoiy tarmog‘i va maktab yangiliklari — barchasi bitta chiroyli platformada.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-white/10 backdrop-blur-2xl border border-white/20">
              {[['Test', 'Xolis'], ['Ijod', 'Esse'], ['Muloqot', 'ZEEMIKO']].map(([a, b]) => (
                <div key={a} className="text-center">
                  <p className="text-xs font-extrabold text-white">{a}</p>
                  <p className="text-[10px] text-sky-200 mt-0.5">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right glass auth card */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          className="lg:col-span-6 relative overflow-hidden rounded-[2.5rem] border border-white/85 bg-white/65 backdrop-blur-2xl shadow-[0_40px_100px_-40px_rgba(30,50,130,.4),inset_0_1px_0_rgba(255,255,255,.95)] p-5 sm:p-8 flex flex-col justify-center"
        >
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-gradient-to-br from-violet-300/35 to-sky-300/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-gradient-to-tr from-amber-300/25 to-rose-300/25 blur-3xl" />
          <StudentAuth classes={classes} onSuccess={onLogin} embedded />
        </motion.div>
      </div>

      {/* Quick hubs */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-extrabold text-slate-900">Bo‘limlarni kashf eting</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {hubs.map((h, idx) => (
            <motion.button
              key={h.title}
              type="button"
              onClick={h.action}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + idx * 0.06 }}
              whileHover={{ y: -4, scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="group relative overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/65 backdrop-blur-2xl p-5 text-left shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] flex items-start gap-4"
            >
              <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br from-sky-300/30 to-violet-300/30 blur-2xl transition-opacity group-hover:opacity-100 opacity-60" />
              <span className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${h.cls} text-white flex items-center justify-center shrink-0 shadow-[0_12px_24px_-10px_rgba(60,80,220,.6)]`}>
                <h.icon className="w-6 h-6" />
              </span>
              <div className="relative min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-extrabold text-slate-900">{h.title}</h3>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{h.desc}</p>
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Feature strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((f, idx) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + idx * 0.05 }}
            whileHover={{ y: -3 }}
            className="group relative overflow-hidden rounded-[1.5rem] border border-white/85 bg-white/60 backdrop-blur-xl p-5 shadow-[0_20px_50px_-36px_rgba(30,50,130,.35)]"
          >
            <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${f.from} ${f.to} text-white flex items-center justify-center shadow-md`}>
              <f.icon className="w-5 h-5" />
            </span>
            <h3 className="mt-3.5 text-sm font-extrabold text-slate-900">{f.title}</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">{f.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
