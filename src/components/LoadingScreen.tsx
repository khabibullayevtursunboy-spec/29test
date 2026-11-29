import { motion, useReducedMotion } from 'motion/react';

const PARTICLES = [
  { left: '12%', top: '22%', size: 6, delay: 0, duration: 6 },
  { left: '84%', top: '18%', size: 8, delay: 1.2, duration: 7 },
  { left: '72%', top: '78%', size: 5, delay: 0.6, duration: 5.5 },
  { left: '22%', top: '72%', size: 7, delay: 1.8, duration: 6.5 },
  { left: '50%', top: '10%', size: 4, delay: 2.4, duration: 5 },
  { left: '92%', top: '52%', size: 5, delay: 0.3, duration: 7.5 },
  { left: '6%', top: '50%', size: 4, delay: 2.1, duration: 6 },
];

export function LoadingScreen({ label = 'Yuklanmoqda...' }: { label?: string }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#f8fbff,#f3f4ff_55%,#faf7ff)]"
    >
      {/* Aurora orblar */}
      <motion.div
        aria-hidden
        animate={reduce ? undefined : { x: [0, 60, -20, 0], y: [0, 40, 70, 0], scale: [1, 1.15, 0.95, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -left-32 -top-32 h-[34rem] w-[34rem] rounded-full bg-sky-400/30 blur-[110px]"
      />
      <motion.div
        aria-hidden
        animate={reduce ? undefined : { x: [0, -70, 30, 0], y: [0, -50, -20, 0], scale: [1, 0.9, 1.12, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -bottom-40 -right-32 h-[36rem] w-[36rem] rounded-full bg-violet-500/25 blur-[120px]"
      />
      <motion.div
        aria-hidden
        animate={reduce ? undefined : { x: [0, 40, -40, 0], y: [0, -30, 30, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-400/20 blur-[100px]"
      />

      {/* Nozik to'r */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:linear-gradient(to_right,rgba(71,85,170,.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(71,85,170,.07)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_72%)]"
      />

      {/* Suzuvchi zarrachalar */}
      {PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          aria-hidden
          animate={reduce ? undefined : { y: [0, -26, 0], opacity: [0.25, 0.9, 0.25] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
          style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
          className="pointer-events-none absolute rounded-full bg-gradient-to-br from-sky-400 to-violet-500 shadow-[0_0_14px_rgba(99,102,241,.7)]"
        />
      ))}

      {/* Shisha kartochka */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-4 flex w-full max-w-sm flex-col items-center gap-8 overflow-hidden rounded-[2.25rem] border border-white/70 bg-white/55 px-10 py-12 text-center shadow-[0_40px_100px_-30px_rgba(49,89,217,.45),inset_0_1px_0_rgba(255,255,255,.9)] backdrop-blur-2xl"
      >
        {/* Karta ustidagi yorug'lik */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/80 to-transparent"
        />
        <motion.div
          aria-hidden
          animate={reduce ? undefined : { x: ['-120%', '220%'] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.2 }}
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent"
        />

        {/* Orbit animatsiyasi */}
        <div className="relative flex h-40 w-40 items-center justify-center">
          {/* Nafas oluvchi nur */}
          <motion.div
            aria-hidden
            animate={reduce ? undefined : { scale: [1, 1.25, 1], opacity: [0.45, 0.8, 0.45] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-3 rounded-full bg-gradient-to-tr from-sky-400 via-indigo-500 to-violet-500 blur-2xl"
          />

          {/* Tashqi halqa */}
          <motion.div
            aria-hidden
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full border border-dashed border-indigo-300/70"
          >
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-sky-500 shadow-[0_0_16px_4px_rgba(14,165,233,.6)]" />
          </motion.div>

          {/* O'rta halqa */}
          <motion.div
            aria-hidden
            animate={reduce ? undefined : { rotate: -360 }}
            transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-4 rounded-full border-2 border-transparent border-r-violet-500/80 border-t-indigo-500"
          />

          {/* Ichki halqa */}
          <motion.div
            aria-hidden
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-8 rounded-full border-[3px] border-transparent border-b-sky-500 border-l-sky-300"
          >
            <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-violet-500 shadow-[0_0_12px_3px_rgba(139,92,246,.6)]" />
          </motion.div>

          {/* Markaziy yadro */}
          <motion.div
            animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-[#10204a] via-[#2858c8] to-[#6a5cff] shadow-[0_18px_40px_-10px_rgba(49,89,217,.8),inset_0_1px_0_rgba(255,255,255,.35)]"
          >
            <div className="absolute inset-0 rounded-[1.5rem] bg-gradient-to-b from-white/25 to-transparent" />
            <div className="relative h-8 w-8 animate-spin rounded-full border-[3px] border-white/25 border-t-white" />
          </motion.div>
        </div>

        {/* Matn */}
        <div className="space-y-2.5">
          <p className="font-display bg-gradient-to-r from-slate-950 via-indigo-700 to-slate-950 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            {label}
          </p>
          <p className="text-sm font-medium text-slate-500">Biroz kuting, ma’lumotlar tayyorlanmoqda</p>
        </div>

        {/* Progress + nuqtalar */}
        <div className="flex w-full flex-col items-center gap-4">
          <div className="relative h-2 w-full max-w-[13rem] overflow-hidden rounded-full bg-slate-200/70 shadow-inner">
            <motion.div
              animate={reduce ? undefined : { x: ['-110%', '210%'] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              className="h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500 shadow-[0_0_14px_rgba(99,102,241,.7)]"
            />
          </div>
          <div className="flex items-center gap-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={reduce ? undefined : { y: [0, -5, 0], opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 1.1, delay: i * 0.16, repeat: Infinity, ease: 'easeInOut' }}
                className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-sky-500 to-violet-500"
              />
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}