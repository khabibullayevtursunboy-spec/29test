import { motion } from 'motion/react';

export function LoadingScreen({ label = 'Yuklanmoqda...' }: { label?: string }) {
  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[radial-gradient(circle_at_20%_20%,rgba(56,132,255,.22),transparent_30%),radial-gradient(circle_at_80%_70%,rgba(121,87,255,.20),transparent_32%),linear-gradient(135deg,#f8fbff,#f3f4ff_55%,#f8f7ff)]"
    >
      <div className="relative flex flex-col items-center gap-7 px-8 py-12 text-center">
        <div className="pointer-events-none absolute inset-[-35%] -z-10 animate-spin-slow opacity-70">
          <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,transparent,rgba(59,130,246,.24),transparent_42%,rgba(139,92,246,.20),transparent_72%,rgba(14,165,233,.18),transparent)] blur-2xl" />
        </div>
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
          className="relative h-24 w-24 rounded-[2rem] bg-white/80 p-3 shadow-[0_24px_70px_-24px_rgba(49,89,217,.48)] backdrop-blur-xl"
        >
          <div className="absolute inset-[-8px] rounded-[2.4rem] bg-gradient-to-tr from-sky-500 via-indigo-500 to-violet-500 opacity-30 blur-xl" />
          <div className="relative flex h-full w-full items-center justify-center rounded-[1.35rem] bg-gradient-to-br from-[#10204a] via-[#2858c8] to-[#6a5cff] text-white shadow-inner">
            <div className="h-10 w-10 rounded-full border-4 border-white/25 border-t-white animate-spin" />
          </div>
        </motion.div>
        <div className="space-y-2">
          <p className="font-display text-xl font-bold tracking-tight text-slate-950">{label}</p>
          <p className="text-sm font-medium text-slate-500">Biroz kuting, ma’lumotlar tayyorlanmoqda</p>
        </div>
        <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/80 shadow-inner">
          <motion.div
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500"
          />
        </div>
      </div>
    </motion.div>
  );
}
