import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Gamepad2,
  Heart,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';

interface RewardGameProps {
  grade: string;
  percentage: number;
  onClose: () => void;
}

type Kind = 'star' | 'gold' | 'gem' | 'bomb' | 'heart' | 'shield' | 'magnet' | 'slow' | 'clock' | 'double';

interface Item {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  kind: Kind;
  rot: number;
  vr: number;
  phase: number;
  glow: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  shape: 'dot' | 'star' | 'spark' | 'confetti';
  rot: number;
  vr: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  vy: number;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  depth: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface PowerState {
  shield: number;
  magnet: number;
  slow: number;
  double: number;
}

const W = 480;
const H = 360;
const BASKET_Y = H - 38;
const BASKET_W = 78;
const GAME_SECONDS = 40;
const MAX_LIVES = 3;

const KIND_INFO: Record<Kind, { label: string; points: number; color: string; power?: keyof PowerState }> = {
  star: { label: 'Yulduz', points: 1, color: '#7dd3fc' },
  gold: { label: 'Oltin', points: 5, color: '#fbbf24' },
  gem: { label: 'Olmos', points: 12, color: '#f472b6' },
  bomb: { label: 'Bomba', points: -5, color: '#ef4444' },
  heart: { label: 'Hayot +1', points: 0, color: '#fb7185' },
  shield: { label: 'Qalqon', points: 2, color: '#38bdf8', power: 'shield' },
  magnet: { label: 'Magnet', points: 2, color: '#a78bfa', power: 'magnet' },
  slow: { label: 'Sekinlashtirish', points: 2, color: '#34d399', power: 'slow' },
  clock: { label: '+5 soniya', points: 2, color: '#fbbf24' },
  double: { label: 'Ikki barobar', points: 2, color: '#f97316', power: 'double' },
};

function makeAudio(isMuted: () => boolean) {
  let ctx: AudioContext | null = null;
  const ensure = () => {
    if (!ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  const tone = (freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, slide = 0) => {
    if (isMuted()) return;
    const c = ensure();
    if (!c) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
      g.gain.setValueAtTime(vol, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch {
      /* ignore */
    }
  };
  return {
    catch: (combo: number) => tone(520 + Math.min(combo, 10) * 45, 0.13, 'triangle', 0.09, 180),
    gold: () => {
      tone(660, 0.12, 'sine', 0.09, 220);
      setTimeout(() => tone(990, 0.16, 'sine', 0.08, 180), 70);
    },
    gem: () => {
      tone(740, 0.1, 'sine', 0.09, 260);
      setTimeout(() => tone(1180, 0.18, 'triangle', 0.08, 200), 60);
      setTimeout(() => tone(1560, 0.2, 'sine', 0.06, 120), 120);
    },
    bomb: () => tone(150, 0.38, 'sawtooth', 0.13, -110),
    power: () => {
      tone(440, 0.1, 'square', 0.05, 220);
      setTimeout(() => tone(880, 0.18, 'triangle', 0.07, 260), 80);
    },
    start: () => tone(360, 0.22, 'triangle', 0.07, 420),
    over: () => {
      tone(523, 0.18, 'triangle', 0.07);
      setTimeout(() => tone(659, 0.18, 'triangle', 0.07), 130);
      setTimeout(() => tone(784, 0.32, 'triangle', 0.07), 260);
    },
  };
}

export function RewardGame({ grade, percentage, onClose }: RewardGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<ReturnType<typeof makeAudio> | null>(null);
  const mutedRef = useRef(false);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [lives, setLives] = useState(MAX_LIVES);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [powers, setPowers] = useState<PowerState>({ shield: 0, magnet: 0, slow: 0, double: 0 });
  const [muted, setMuted] = useState(false);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  const [best, setBest] = useState(0);
  const [showHelp, setShowHelp] = useState(false);

  const gradeNum = ['2', '3', '4', '5'].includes(String(grade)) ? Number(grade) : 4;
  const levelRef = useRef(1);

  const st = useRef({
    basketX: W / 2,
    basketPrevX: W / 2,
    items: [] as Item[],
    particles: [] as Particle[],
    popups: [] as Popup[],
    bgStars: [] as BgStar[],
    shooters: [] as ShootingStar[],
    score: 0,
    lives: MAX_LIVES,
    combo: 0,
    maxCombo: 0,
    timeLeft: GAME_SECONDS,
    powers: { shield: 0, magnet: 0, slow: 0, double: 0 } as PowerState,
    running: false,
    paused: false,
    lastSpawn: 0,
    lastShooter: 0,
    pointerX: null as number | null,
    keys: { left: false, right: false },
    shake: 0,
    flash: 0,
    flashColor: '#ffffff',
    time: 0,
  });

  useEffect(() => {
    const s = st.current;
    s.bgStars = Array.from({ length: 130 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.4 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      speed: 1 + Math.random() * 3,
      depth: 0.2 + Math.random() * 0.8,
    }));
    try {
      const saved = Number(localStorage.getItem('star_catch_best_v2') || 0);
      if (Number.isFinite(saved)) setBest(saved);
    } catch {
      /* ignore */
    }
    audioRef.current = makeAudio(() => mutedRef.current);
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count: number, shape: Particle['shape'] = 'dot', power = 1) => {
    const s = st.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (40 + Math.random() * 150) * power;
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.45 + Math.random() * 0.5,
        maxLife: 0.95,
        size: 2 + Math.random() * 3.5,
        color,
        gravity: shape === 'confetti' ? 90 : 180,
        shape,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 8,
      });
    }
    if (s.particles.length > 420) s.particles.splice(0, s.particles.length - 420);
  }, []);

  const addPopup = useCallback((x: number, y: number, text: string, color: string) => {
    st.current.popups.push({ x, y, text, color, life: 1, maxLife: 1, vy: -46 });
  }, []);

  const finish = useCallback(() => {
    const s = st.current;
    s.running = false;
    s.timeLeft = 0;
    setPhase('over');
    setScore(s.score);
    setLives(s.lives);
    setTimeLeft(0);
    setBest((prev) => {
      const nb = Math.max(prev, s.score);
      try { localStorage.setItem('star_catch_best_v2', String(nb)); } catch { /* ignore */ }
      return nb;
    });
    audioRef.current?.over();
    // confetti
    const colors = ['#fbbf24', '#38bdf8', '#f472b6', '#34d399', '#a78bfa', '#fb7185'];
    for (let i = 0; i < 90; i++) {
      s.particles.push({
        x: Math.random() * W,
        y: -10 - Math.random() * 90,
        vx: (Math.random() - 0.5) * 70,
        vy: 40 + Math.random() * 90,
        life: 2.2 + Math.random() * 1.2,
        maxLife: 3.4,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        gravity: 55,
        shape: 'confetti',
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }, []);

  const start = useCallback(() => {
    const s = st.current;
    s.items = [];
    s.particles = [];
    s.popups = [];
    s.score = 0;
    s.lives = MAX_LIVES;
    s.combo = 0;
    s.maxCombo = 0;
    s.timeLeft = GAME_SECONDS;
    s.powers = { shield: 0, magnet: 0, slow: 0, double: 0 };
    s.running = true;
    s.paused = false;
    s.lastSpawn = 0;
    s.pointerX = null;
    s.shake = 0;
    s.flash = 0;
    levelRef.current = 1;
    setScore(0);
    setLives(MAX_LIVES);
    setCombo(0);
    setMaxCombo(0);
    setPowers({ shield: 0, magnet: 0, slow: 0, double: 0 });
    setTimeLeft(GAME_SECONDS);
    setPhase('playing');
    audioRef.current?.start();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const s = st.current;
    let raf = 0;
    let last = performance.now();
    let hudTick = 0;

    const starPath = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.44;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const drawStar = (x: number, y: number, r: number, rot: number, gold = false) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      if (gold) {
        g.addColorStop(0, '#fffbeb');
        g.addColorStop(0.35, '#fde047');
        g.addColorStop(0.75, '#f59e0b');
        g.addColorStop(1, '#b45309');
      } else {
        g.addColorStop(0, '#f0f9ff');
        g.addColorStop(0.35, '#7dd3fc');
        g.addColorStop(0.75, '#0ea5e9');
        g.addColorStop(1, '#0369a1');
      }
      ctx.shadowColor = gold ? 'rgba(251,191,36,.85)' : 'rgba(56,189,248,.8)';
      ctx.shadowBlur = 16;
      starPath(r);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = gold ? 'rgba(255,251,235,.9)' : 'rgba(224,242,254,.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // specular highlight
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, -r * 0.28, r * 0.18, r * 0.1, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fill();
      ctx.restore();
    };

    const drawGem = (x: number, y: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.shadowColor = 'rgba(244,114,182,.9)';
      ctx.shadowBlur = 18;
      const top = -r * 1.15;
      const bot = r * 1.15;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(r * 0.9, -r * 0.2);
      ctx.lineTo(0, bot);
      ctx.lineTo(-r * 0.9, -r * 0.2);
      ctx.closePath();
      const g = ctx.createLinearGradient(-r, top, r, bot);
      g.addColorStop(0, '#fdf2f8');
      g.addColorStop(0.35, '#f9a8d4');
      g.addColorStop(0.7, '#ec4899');
      g.addColorStop(1, '#9d174d');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      // facets
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(r * 0.9, -r * 0.2);
      ctx.lineTo(0, -r * 0.2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(-r * 0.9, -r * 0.2);
      ctx.lineTo(0, -r * 0.2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.2);
      ctx.lineTo(r * 0.9, -r * 0.2);
      ctx.lineTo(0, bot);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };

    const drawBomb = (x: number, y: number, r: number, t: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = 'rgba(239,68,68,.75)';
      ctx.shadowBlur = 14;
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.3, '#475569');
      g.addColorStop(0.75, '#1e293b');
      g.addColorStop(1, '#0f172a');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.fill();
      // fuse + animated spark
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(4, -r - 8, 9, -r - 10);
      ctx.stroke();
      const flick = 2.5 + Math.sin(t * 24) * 1.2;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(9, -r - 10, flick, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.restore();
    };

    const drawOrb = (x: number, y: number, r: number, kind: Kind, t: number) => {
      const info = KIND_INFO[kind];
      const color = info.color;
      ctx.save();
      ctx.translate(x, y);
      const pulse = 1 + Math.sin(t * 6) * 0.07;
      ctx.scale(pulse, pulse);
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(15,23,42,.85)');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // orbiting ring
      ctx.rotate(t * 1.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.35, r * 0.42, 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      // symbol
      const sym: Partial<Record<Kind, string>> = {
        heart: '♥', shield: '🛡', magnet: '🧲', slow: '❄', clock: '+5s',
      };
      ctx.save();
      ctx.font = `${kind === 'clock' || kind === 'double' ? 9 : 12}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(sym[kind] || '?', x, y + 0.5);
      ctx.restore();
    };

    const drawBackground = (t: number, dt: number) => {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#070d24');
      sky.addColorStop(0.45, '#131d47');
      sky.addColorStop(0.8, '#1e2c68');
      sky.addColorStop(1, '#101936');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // nebula clouds
      const neb = [
        { x: W * 0.2, y: H * 0.3, r: 150, c: 'rgba(99,102,241,.16)' },
        { x: W * 0.85, y: H * 0.22, r: 130, c: 'rgba(56,189,248,.12)' },
        { x: W * 0.55, y: H * 0.65, r: 170, c: 'rgba(168,85,247,.10)' },
      ];
      for (const n of neb) {
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
        g.addColorStop(0, n.c);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // parallax twinkling stars
      for (const bs of s.bgStars) {
        const tw = 0.45 + 0.55 * Math.sin(t * bs.speed + bs.phase);
        const drift = (t * 6 * bs.depth) % W;
        const px = (bs.x - drift + W) % W;
        ctx.globalAlpha = tw * (0.4 + bs.depth * 0.6);
        ctx.beginPath();
        ctx.arc(px, bs.y, bs.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // shooting star
      if (s.shooters.length === 0 && Math.random() < dt * 0.35) {
        s.shooters.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.45,
          vx: -220 - Math.random() * 120,
          vy: 80 + Math.random() * 60,
          life: 0.7,
          maxLife: 0.7,
        });
      }
      for (const sh of s.shooters) {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.life -= dt;
        const a = Math.max(0, sh.life / sh.maxLife);
        const g = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 0.15, sh.y - sh.vy * 0.15);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 0.15, sh.y - sh.vy * 0.15);
        ctx.stroke();
      }
      s.shooters = s.shooters.filter((sh) => sh.life > 0);

      // moon
      const mx = W - 66;
      const my = 62;
      const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 54);
      mg.addColorStop(0, 'rgba(254,243,199,.35)');
      mg.addColorStop(1, 'rgba(254,243,199,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, 54, 0, Math.PI * 2);
      ctx.fill();
      const moon = ctx.createRadialGradient(mx - 7, my - 7, 2, mx, my, 22);
      moon.addColorStop(0, '#fffbeb');
      moon.addColorStop(0.7, '#fde68a');
      moon.addColorStop(1, '#d97706');
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fillStyle = moon;
      ctx.fill();
      ctx.fillStyle = 'rgba(180,83,9,.18)';
      ctx.beginPath(); ctx.arc(mx - 6, my - 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 6, my + 5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 2, my - 8, 2.2, 0, Math.PI * 2); ctx.fill();

      // distant mountain silhouettes
      ctx.fillStyle = 'rgba(9,14,38,.9)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      const peaks = [0, 60, 110, 175, 230, 290, 350, 410, 480];
      const heights = [H - 60, H - 92, H - 55, H - 108, H - 62, H - 96, H - 58, H - 84, H - 64];
      ctx.lineTo(0, heights[0]);
      for (let i = 1; i < peaks.length; i++) ctx.lineTo(peaks[i], heights[i]);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // ground glow
      const gg = ctx.createLinearGradient(0, H - 46, 0, H);
      gg.addColorStop(0, 'rgba(56,189,248,0)');
      gg.addColorStop(1, 'rgba(56,189,248,.18)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, H - 46, W, 46);
    };

    const drawBasket = (t: number) => {
      const x = s.basketX;
      const tilt = Math.max(-0.18, Math.min(0.18, (x - s.basketPrevX) * 0.04));
      ctx.save();
      ctx.translate(x, BASKET_Y);
      ctx.rotate(tilt);

      // thruster glow
      if (s.running && !s.paused) {
        const flame = 12 + Math.sin(t * 30) * 4;
        const fg = ctx.createLinearGradient(0, 10, 0, 10 + flame);
        fg.addColorStop(0, 'rgba(56,189,248,.85)');
        fg.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-12, 10);
        ctx.lineTo(0, 10 + flame);
        ctx.lineTo(12, 10);
        ctx.closePath();
        ctx.fill();
      }

      const body = ctx.createLinearGradient(0, -16, 0, 14);
      body.addColorStop(0, '#60a5fa');
      body.addColorStop(0.4, '#1d4ed8');
      body.addColorStop(1, '#0f172a');
      ctx.shadowColor = s.powers.shield > 0 ? 'rgba(56,189,248,.9)' : 'rgba(59,130,246,.6)';
      ctx.shadowBlur = s.powers.shield > 0 ? 24 : 12;
      ctx.beginPath();
      ctx.moveTo(-BASKET_W / 2, -12);
      ctx.lineTo(BASKET_W / 2, -12);
      ctx.lineTo(BASKET_W / 2 - 12, 12);
      ctx.lineTo(-BASKET_W / 2 + 12, 12);
      ctx.closePath();
      ctx.fillStyle = body;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 2;
      ctx.stroke();

      // rim highlight
      ctx.beginPath();
      ctx.moveTo(-BASKET_W / 2, -12);
      ctx.lineTo(BASKET_W / 2, -12);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.stroke();

      // shield aura
      if (s.powers.shield > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, BASKET_W / 2 + 10, Math.PI, 0);
        ctx.strokeStyle = 'rgba(125,211,252,.85)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      // magnet aura
      if (s.powers.magnet > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, BASKET_W / 2 + 22 + Math.sin(t * 8) * 4, Math.PI, 0);
        ctx.strokeStyle = 'rgba(167,139,250,.7)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      let dt = Math.min(0.045, (now - last) / 1000);
      last = now;
      const s = st.current;
      s.time += dt;
      const t = s.time;

      // shake
      ctx.save();
      if (s.shake > 0) {
        s.shake = Math.max(0, s.shake - dt * 2.5);
        const amp = s.shake * 9;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      drawBackground(t, dt);

      if (s.running && !s.paused) {
        const level = Math.min(6, 1 + Math.floor(s.score / 45));
        levelRef.current = level;
        const speed = 340 + level * 12;
        s.basketPrevX = s.basketX;
        if (s.keys.left) s.basketX -= speed * dt;
        if (s.keys.right) s.basketX += speed * dt;
        if (s.pointerX !== null) {
          s.basketX += (s.pointerX - s.basketX) * Math.min(1, dt * 18);
        }
        s.basketX = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, s.basketX));

        // power timers
        (Object.keys(s.powers) as (keyof PowerState)[]).forEach((k) => {
          if (s.powers[k] > 0) s.powers[k] = Math.max(0, s.powers[k] - dt);
        });

        // time
        s.timeLeft -= dt;
        if (s.timeLeft <= 0) {
          finish();
        } else {
          const tt = Math.ceil(s.timeLeft);
          hudTick += dt;
          if (hudTick > 0.1) {
            hudTick = 0;
            setTimeLeft(tt);
            setCombo(s.combo);
            setMaxCombo(s.maxCombo);
            setLives(s.lives);
            setScore(s.score);
            setPowers({ ...s.powers });
          }
        }

        // spawn
        const spawnInterval = Math.max(0.24, 0.72 - level * 0.06 - gradeNum * 0.03) * (s.powers.slow > 0 ? 1.5 : 1);
        if (now - s.lastSpawn > spawnInterval * 1000) {
          s.lastSpawn = now;
          const roll = Math.random();
          const bombP = 0.13 + (5 - gradeNum) * 0.025 + level * 0.01;
          let kind: Kind = 'star';
          if (roll < bombP) kind = 'bomb';
          else if (roll < bombP + 0.14) kind = 'gold';
          else if (roll < bombP + 0.2) kind = 'gem';
          else if (roll < bombP + 0.24) kind = 'heart';
          else if (roll < bombP + 0.28) kind = 'shield';
          else if (roll < bombP + 0.32) kind = 'magnet';
          else if (roll < bombP + 0.36) kind = 'slow';
          else if (roll < bombP + 0.40) kind = 'clock';
          else if (roll < bombP + 0.44) kind = 'double';
          const r = kind === 'gem' ? 12 : kind === 'bomb' ? 12 : 13;
          s.items.push({
            x: 24 + Math.random() * (W - 48),
            y: -20,
            r,
            vy: (90 + Math.random() * 70 + level * 14 + gradeNum * 6) * (s.powers.slow > 0 ? 0.55 : 1),
            vx: (Math.random() - 0.5) * 34,
            kind,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 2.6,
            phase: Math.random() * Math.PI * 2,
            glow: 1,
          });
        }

        // update items
        const kept: Item[] = [];
        for (const it of s.items) {
          it.y += it.vy * dt;
          it.x += it.vx * dt;
          it.rot += it.vr * dt;
          if (it.x < 14 || it.x > W - 14) it.vx *= -1;

          // magnet pull
          if (s.powers.magnet > 0 && !['bomb', 'heart'].includes(it.kind)) {
            const dx = s.basketX - it.x;
            const dy = BASKET_Y - 12 - it.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 165 && dist > 1) {
              it.x += (dx / dist) * 170 * dt;
              it.y += (dy / dist) * 130 * dt;
            }
          }

          const caught =
            it.y + it.r >= BASKET_Y - 16 &&
            it.y - it.r <= BASKET_Y + 10 &&
            Math.abs(it.x - s.basketX) <= BASKET_W / 2 + it.r * 0.55;

          if (caught) {
            const info = KIND_INFO[it.kind];
            if (it.kind === 'bomb') {
              if (s.powers.shield > 0) {
                s.powers.shield = 0;
                addPopup(it.x, it.y - 12, 'Qalqon!', '#38bdf8');
                spawnBurst(it.x, it.y, '#38bdf8', 22, 'spark', 1.2);
                audioRef.current?.power();
              } else {
                s.score = Math.max(0, s.score - 5);
                s.combo = 0;
                s.lives = Math.max(0, s.lives - 1);
                s.shake = 1;
                s.flash = 0.5;
                s.flashColor = '#ef4444';
                addPopup(it.x, it.y - 12, '-5', '#ef4444');
                spawnBurst(it.x, it.y, '#ef4444', 26, 'spark', 1.4);
                spawnBurst(it.x, it.y, '#fb923c', 14, 'dot', 1.2);
                audioRef.current?.bomb();
              }
            } else if (it.kind === 'heart') {
              s.lives = Math.min(MAX_LIVES, s.lives + 1);
              addPopup(it.x, it.y - 12, '+1 ♥', '#fb7185');
              spawnBurst(it.x, it.y, '#fb7185', 18, 'star');
              audioRef.current?.power();
            } else if (it.kind === 'clock') {
              s.timeLeft = Math.min(GAME_SECONDS + 15, s.timeLeft + 5);
              addPopup(it.x, it.y - 12, '+5s', '#fbbf24');
              spawnBurst(it.x, it.y, '#fbbf24', 18, 'star');
              audioRef.current?.power();
            } else {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              const mult = s.combo >= 12 ? 4 : s.combo >= 7 ? 3 : s.combo >= 3 ? 2 : 1;
              const earned = info.points * mult * (s.powers.double > 0 ? 2 : 1);
              s.score += earned;
              addPopup(it.x, it.y - 12, `+${earned}${mult > 1 ? ` x${mult}` : ''}`, info.color);
              spawnBurst(it.x, it.y, info.color, it.kind === 'gem' ? 28 : it.kind === 'gold' ? 20 : 12, 'star', it.kind === 'gem' ? 1.4 : 1);
              if (info.power) {
                s.powers[info.power] = 7;
                addPopup(it.x, it.y - 34, info.label, info.color);
                audioRef.current?.power();
              } else if (it.kind === 'gem') {
                audioRef.current?.gem();
              } else if (it.kind === 'gold') {
                audioRef.current?.gold();
              } else {
                audioRef.current?.catch(s.combo);
              }
            }
            setScore(s.score);
            setLives(s.lives);
            setCombo(s.combo);
            setMaxCombo(s.maxCombo);
            setPowers({ ...s.powers });
            continue;
          }
          if (it.y < H + 24) kept.push(it);
          else if (it.kind !== 'bomb') {
            s.combo = 0;
            setCombo(0);
          }
        }
        s.items = kept;

        if (s.lives <= 0) finish();
      }

      // draw items
      for (const it of s.items) {
        const bob = Math.sin(t * 4 + it.phase) * 0.08 + 1;
        if (it.kind === 'bomb') drawBomb(it.x, it.y, it.r, t);
        else if (it.kind === 'gem') drawGem(it.x, it.y, it.r, it.rot);
        else if (it.kind === 'star' || it.kind === 'gold') drawStar(it.x, it.y, it.r * bob, it.rot, it.kind === 'gold');
        else drawOrb(it.x, it.y, it.r, it.kind, t);
      }

      // particles
      const aliveParticles: Particle[] = [];
      for (const p of s.particles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const alpha = Math.min(1, p.life / (p.maxLife * 0.6));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 'confetti') {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        } else if (p.shape === 'star') {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 6;
          starPath(p.size);
          ctx.fill();
        } else if (p.shape === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(0, p.size);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        aliveParticles.push(p);
      }
      s.particles = aliveParticles;

      // popups
      const alivePopups: Popup[] = [];
      for (const pp of s.popups) {
        pp.life -= dt * 1.3;
        if (pp.life <= 0) continue;
        pp.y += pp.vy * dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, pp.life);
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,.7)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
        alivePopups.push(pp);
      }
      s.popups = alivePopups;

      // flash
      if (s.flash > 0) {
        s.flash = Math.max(0, s.flash - dt * 1.8);
        ctx.fillStyle = s.flashColor;
        ctx.globalAlpha = s.flash * 0.28;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      drawBasket(t);
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [addPopup, finish, spawnBurst, gradeNum]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') st.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') st.current.keys.right = true;
      if (e.key === ' ' || e.key === 'Escape') {
        if (st.current.running) {
          e.preventDefault();
          st.current.paused = !st.current.paused;
          setPhase(st.current.paused ? 'paused' : 'playing');
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') st.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') st.current.keys.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const togglePause = () => {
    const s = st.current;
    if (!s.running) return;
    s.paused = !s.paused;
    setPhase(s.paused ? 'paused' : 'playing');
  };

  const medal = score >= 90 ? '🏆 Afsonaviy!' : score >= 55 ? '🥇 Ajoyib!' : score >= 30 ? '⭐ Zo‘r!' : '👏 Yaxshi urinish!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        className="relative w-full max-w-xl overflow-hidden rounded-[2rem] border border-white/20 bg-[#0b1230] text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,.8)]"
      >
        <div className="bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] px-5 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-3 border-b border-white/10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              <Gamepad2 className="w-3.5 h-3.5" /> Test tugadi · mukofot o‘yini
            </span>
            <h3 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight">Yulduzlar Shohligi</h3>
            <p className="mt-1 text-xs text-blue-100/90">
              Baho: <strong className="text-amber-300">{grade}</strong> ({Math.round(percentage)}%) · Yulduzlarni tuting, bombadan qoching
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Ovoz"
              title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Qoidalar"
              title="Qoidalar"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {/* HUD */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5">
            <div className="flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300 tabular-nums">
                <Trophy className="w-4 h-4" /> {score}
              </span>
              <span className="text-[11px] text-slate-400">Rekord: <strong className="text-slate-200">{best}</strong></span>
              {combo >= 3 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  <Zap className="w-3 h-3" /> Kombo {combo}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-0.5" title="Hayot">
                {Array.from({ length: MAX_LIVES }, (_, i) => (
                  <Heart key={i} className={`w-4 h-4 ${i < lives ? 'text-rose-500 fill-rose-500' : 'text-slate-600'}`} />
                ))}
              </div>
              <span className={`font-mono text-sm font-bold tabular-nums ${timeLeft <= 10 ? 'text-rose-400' : 'text-sky-300'}`}>
                ⏱ {timeLeft}s
              </span>
              {phase === 'playing' || phase === 'paused' ? (
                <button
                  type="button"
                  onClick={togglePause}
                  className="rounded-lg bg-white/10 hover:bg-white/20 p-1.5 text-white"
                  aria-label={phase === 'paused' ? 'Davom etish' : 'To‘xtatish'}
                >
                  {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              ) : null}
            </div>
          </div>

          {/* Active power-ups */}
          {(powers.shield > 0 || powers.magnet > 0 || powers.slow > 0 || powers.double > 0) ? (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {powers.shield > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 border border-sky-400/40 px-2.5 py-1 text-sky-200"><Shield className="w-3 h-3" /> Qalqon {powers.shield.toFixed(0)}s</span> : null}
              {powers.magnet > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 border border-violet-400/40 px-2.5 py-1 text-violet-200"><Magnet className="w-3 h-3" /> Magnet {powers.magnet.toFixed(0)}s</span> : null}
              {powers.slow > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-emerald-200">❄ Sekin {powers.slow.toFixed(0)}s</span> : null}
              {powers.double > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-amber-200">×2 {powers.double.toFixed(0)}s</span> : null}
            </div>
          ) : null}

          {/* Canvas */}
          <div className="relative overflow-hidden rounded-2xl border border-white/15 shadow-[0_20px_50px_-20px_rgba(0,0,0,.8)]">
            <canvas
              ref={canvasRef}
              className="block w-full touch-none"
              style={{ aspectRatio: `${W} / ${H}` }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                st.current.pointerX = ((e.clientX - rect.left) / rect.width) * W;
                st.current.keys.left = false;
                st.current.keys.right = false;
              }}
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                st.current.pointerX = ((e.clientX - rect.left) / rect.width) * W;
              }}
            />
            {phase === 'ready' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#070d24]/70 backdrop-blur-sm text-center px-6">
                <Sparkles className="w-10 h-10 text-amber-300" />
                <p className="text-sm font-semibold text-white">
                  Kemani sichqoncha/barmoq yoki <kbd className="px-1.5 py-0.5 rounded bg-white/15">← →</kbd> bilan boshqaring.
                </p>
                <p className="text-xs text-blue-200/80">Yulduz +1 · Oltin +5 · Olmos +12 · Ketma-ket tutish komboni oshiradi</p>
                <button
                  type="button"
                  onClick={start}
                  className="rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 px-7 py-3 text-sm font-extrabold text-slate-900 shadow-lg hover:brightness-110"
                >
                  O‘ynashni boshlash
                </button>
              </div>
            ) : null}
            {phase === 'paused' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#070d24]/75 backdrop-blur-sm text-center px-6">
                <Pause className="w-10 h-10 text-sky-300" />
                <p className="text-lg font-extrabold">O‘yin to‘xtatildi</p>
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
                >
                  <Play className="w-4 h-4" /> Davom etish
                </button>
              </div>
            ) : null}
            {phase === 'over' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#070d24]/80 backdrop-blur-sm text-center px-6">
                <div className="text-4xl">{score >= 90 ? '🏆' : score >= 55 ? '🥇' : score >= 30 ? '⭐' : '🎉'}</div>
                <p className="text-xl font-extrabold text-white">{medal}</p>
                <p className="text-sm text-blue-100">
                  <strong className="text-amber-300 text-base">{score} ball</strong> · Eng uzun kombo: <strong>{maxCombo}</strong>
                </p>
                <p className="text-xs text-slate-400">Rekord: {best}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={start}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
                  >
                    <RotateCcw className="w-4 h-4" /> Yana o‘ynash
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                  >
                    Yakunlash
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {showHelp ? (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 text-xs text-slate-200 space-y-1.5">
              <p className="font-bold text-amber-300">Qoidalar va kuchaytirgichlar</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <span>⭐ Ko‘k yulduz: +1</span><span>🌟 Oltin yulduz: +5</span>
                <span>💎 Olmos: +12</span><span>💣 Bomba: −5 va −1 hayot</span>
                <span>❤️ Hayot: +1</span><span>🛡 Qalqon: 1 bombadan himoya</span>
                <span>🧲 Magnet: yulduzlarni tortadi</span><span>❄ Sekin: tezlikni pasaytiradi</span>
                <span>⏱ +5s: vaqt qo‘shadi</span><span>⚡ Kombo: ball ko‘paytuvchi</span>
              </div>
              <p className="text-slate-400 pt-1">Bo‘shliq / Esc — to‘xtatish. Bu o‘yin test natijasiga ta’sir qilmaydi.</p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 text-center">
              Bu o‘yin faqat ko‘ngil ochish uchun — test natijangizga ta’sir qilmaydi.
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
