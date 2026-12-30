import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Gamepad2, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';

interface RewardGameProps {
  grade: string;
  percentage: number;
  onClose: () => void;
}

interface Falling {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  kind: 'star' | 'gold' | 'bomb';
  rot: number;
  vr: number;
}

const GAME_SECONDS = 35;

export function RewardGame({ grade, percentage, onClose }: RewardGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [best, setBest] = useState(0);

  const stateRef = useRef({
    basketX: 200,
    items: [] as Falling[],
    score: 0,
    timeLeft: GAME_SECONDS,
    running: false,
    lastSpawn: 0,
    pointerX: null as number | null,
    keys: { left: false, right: false },
  });

  const gradeNum = ['2', '3', '4', '5'].includes(String(grade)) ? Number(grade) : 4;

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem('star_catch_best') || 0);
      if (Number.isFinite(saved)) setBest(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 420;
    const H = 340;
    canvas.width = W;
    canvas.height = H;

    const st = stateRef.current;
    let raf = 0;
    let last = performance.now();

    const drawStar = (x: number, y: number, r: number, color: string, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();
    };

    const drawBomb = (x: number, y: number, r: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.fillRect(x - 2, y - r - 6, 4, 6);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(x, y - r - 7, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, W, H);
      // background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#eef4ff');
      bg.addColorStop(1, '#e0e7ff');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const basketY = H - 34;
      const basketW = 66;

      if (st.running) {
        const speed = 320;
        if (st.keys.left) st.basketX -= speed * dt;
        if (st.keys.right) st.basketX += speed * dt;
        if (st.pointerX !== null) st.basketX = st.pointerX;
        st.basketX = Math.max(basketW / 2, Math.min(W - basketW / 2, st.basketX));

        st.timeLeft -= dt;
        if (st.timeLeft <= 0) {
          st.timeLeft = 0;
          st.running = false;
          setTimeLeft(0);
          setPhase('over');
          setScore(st.score);
          setBest((prev) => {
            const nb = Math.max(prev, st.score);
            try { localStorage.setItem('star_catch_best', String(nb)); } catch { /* ignore */ }
            return nb;
          });
        } else {
          setTimeLeft(Math.ceil(st.timeLeft));
        }

        // spawn
        if (now - st.lastSpawn > Math.max(320, 620 - gradeNum * 55)) {
          st.lastSpawn = now;
          const bombChance = 0.12 + (5 - gradeNum) * 0.03;
          const roll = Math.random();
          const kind: Falling['kind'] = roll < bombChance ? 'bomb' : (roll < bombChance + 0.2 ? 'gold' : 'star');
          st.items.push({
            x: 22 + Math.random() * (W - 44),
            y: -16,
            r: kind === 'bomb' ? 11 : 12,
            vy: 95 + Math.random() * 75 + gradeNum * 8,
            vx: (Math.random() - 0.5) * 26,
            kind,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 2.5,
          });
        }

        // update items
        const kept: Falling[] = [];
        for (const it of st.items) {
          it.y += it.vy * dt;
          it.x += it.vx * dt;
          it.rot += it.vr * dt;
          if (it.x < 12 || it.x > W - 12) it.vx *= -1;
          const caught =
            it.y + it.r >= basketY - 14 &&
            it.y - it.r <= basketY + 12 &&
            Math.abs(it.x - st.basketX) <= basketW / 2 + it.r * 0.5;
          if (caught) {
            if (it.kind === 'bomb') st.score = Math.max(0, st.score - 5);
            else st.score += it.kind === 'gold' ? 5 : 1;
            continue;
          }
          if (it.y < H + 20) kept.push(it);
        }
        st.items = kept;
      }

      // draw items
      for (const it of st.items) {
        if (it.kind === 'bomb') drawBomb(it.x, it.y, it.r);
        else drawStar(it.x, it.y, it.r, it.kind === 'gold' ? '#f59e0b' : '#38bdf8', it.rot);
      }

      // draw basket
      ctx.save();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.roundRect(st.basketX - basketW / 2, basketY - 12, basketW, 26, [0, 0, 12, 12]);
      ctx.fill();
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(st.basketX - basketW / 2, basketY - 12);
      ctx.lineTo(st.basketX - basketW / 2 - 4, basketY - 22);
      ctx.moveTo(st.basketX + basketW / 2, basketY - 12);
      ctx.lineTo(st.basketX + basketW / 2 + 4, basketY - 22);
      ctx.stroke();
      ctx.restore();

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [gradeNum]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const start = () => {
    const st = stateRef.current;
    st.items = [];
    st.score = 0;
    st.timeLeft = GAME_SECONDS;
    st.running = true;
    st.lastSpawn = 0;
    st.pointerX = null;
    setScore(0);
    setTimeLeft(GAME_SECONDS);
    setPhase('playing');
  };

  const medal = score >= 60 ? '🏆 Ajoyib!' : score >= 30 ? '⭐ Zo‘r!' : '👏 Yaxshi urinish!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="relative w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_40px_100px_-30px_rgba(20,40,120,.6)]"
      >
        <div className="bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              <Gamepad2 className="w-3.5 h-3.5" /> Test tugadi · kichik o‘yin
            </span>
            <h3 className="mt-2 text-xl font-extrabold tracking-tight">Yulduzlarni tut!</h3>
            <p className="mt-1 text-xs text-blue-100/90">
              Bahoingiz: <strong className="text-amber-300">{grade}</strong> ({Math.round(percentage)}%) · Ko‘k yulduz +1, oltin +5, bomba −5
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label="Yopish"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Ball: <span className="tabular-nums text-sky-700">{phase === 'playing' ? score : score}</span></span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="tabular-nums">⏱ {timeLeft}s</span>
              <span className="tabular-nums">Rekord: {best}</span>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            <canvas
              ref={canvasRef}
              className="block w-full touch-none"
              style={{ aspectRatio: '420 / 340' }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 420;
                stateRef.current.pointerX = x;
                stateRef.current.keys.left = false;
                stateRef.current.keys.right = false;
              }}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                stateRef.current.pointerX = ((e.clientX - rect.left) / rect.width) * 420;
              }}
            />
            {phase === 'ready' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/75 backdrop-blur-sm text-center px-6">
                <Sparkles className="w-9 h-9 text-sky-600" />
                <p className="text-sm font-semibold text-slate-800">
                  Savatni sichqoncha/barmoq yoki ← → tugmalari bilan harakatlantiring va yulduzlarni tuting!
                </p>
                <button
                  type="button"
                  onClick={start}
                  className="rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] px-6 py-3 text-sm font-bold text-white shadow-lg hover:brightness-110"
                >
                  O‘ynashni boshlash
                </button>
              </div>
            ) : null}
            {phase === 'over' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/85 backdrop-blur-sm text-center px-6">
                <div className="text-4xl">{score >= 60 ? '🏆' : score >= 30 ? '⭐' : '🎉'}</div>
                <p className="text-lg font-extrabold text-slate-900">{medal}</p>
                <p className="text-sm text-slate-600">Siz <strong className="text-sky-700">{score} ball</strong> yig‘dingiz!</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={start}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-700"
                  >
                    <RotateCcw className="w-4 h-4" /> Yana o‘ynash
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
                  >
                    Yakunlash
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Bu o‘yin faqat ko‘ngil ochish uchun — test natijangizga ta’sir qilmaydi.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
