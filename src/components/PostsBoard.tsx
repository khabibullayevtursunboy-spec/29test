import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  MessageSquareText,
  Pin,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiRequest, resolveUrl } from '../lib/api';
import type { PostItem } from '../types';

const EMOJIS: Array<{ key: string; emoji: string; label: string }> = [
  { key: 'like', emoji: '👍', label: 'Like' },
  { key: 'love', emoji: '❤️', label: 'Sevgi' },
  { key: 'fire', emoji: '🔥', label: 'Ajoyib' },
  { key: 'clap', emoji: '👏', label: 'Olqish' },
  { key: 'wow', emoji: '😮', label: 'Vow' },
];

function getVisitorId(): string {
  try {
    let id = localStorage.getItem('post_visitor_id');
    if (!id) {
      id = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('post_visitor_id', id);
    }
    return id;
  } catch {
    return 'v_anonymous';
  }
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleString('uz-UZ', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return s;
  }
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
}

function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export function PostsBoard({ onBack, schoolName }: { onBack: () => void; schoolName: string }) {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | PostItem['kind']>('all');
  const [reactingId, setReactingId] = useState<number | null>(null);
  const visitorId = useRef(getVisitorId());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ posts: PostItem[] }>(`/api/public/posts?visitorId=${encodeURIComponent(visitorId.current)}`);
      setPosts(data.posts || []);
    } catch (e: any) {
      setError(e?.message || 'Postlarni yuklashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const react = async (postId: number, emoji: string) => {
    if (reactingId === postId) return;
    setReactingId(postId);
    try {
      const updated = await apiRequest<PostItem>(`/api/public/posts/${postId}/react`, {
        method: 'POST',
        body: JSON.stringify({ visitorId: visitorId.current, emoji }),
      });
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    } catch {
      /* ignore */
    } finally {
      setReactingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter !== 'all' && p.kind !== filter) return false;
      if (!q) return true;
      return (p.title + ' ' + p.body + ' ' + p.media_name).toLowerCase().includes(q);
    });
  }, [posts, query, filter]);

  const kindIcon = (kind: PostItem['kind']) => {
    if (kind === 'image') return <ImageIcon className="w-3.5 h-3.5" />;
    if (kind === 'video') return <Film className="w-3.5 h-3.5" />;
    if (kind === 'file') return <FileText className="w-3.5 h-3.5" />;
    return <MessageSquareText className="w-3.5 h-3.5" />;
  };

  const kindLabel = (kind: PostItem['kind']) => {
    return kind === 'image' ? 'Rasm' : kind === 'video' ? 'Video' : kind === 'file' ? 'Fayl' : 'Matn';
  };

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {/* Liquid glass hero */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative isolate overflow-hidden rounded-[2.25rem] border border-white/80 bg-white/55 backdrop-blur-2xl shadow-[0_40px_100px_-40px_rgba(30,60,180,.45),inset_0_1px_0_rgba(255,255,255,.95)] p-6 sm:p-9 mb-8"
      >
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-gradient-to-br from-sky-300/60 to-indigo-400/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gradient-to-tr from-violet-300/50 to-fuchsia-300/40 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-sm mb-4"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Orqaga
            </button>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700">
              <Sparkles className="w-3.5 h-3.5" /> {schoolName}
            </span>
            <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Xabibullayev <span className="bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent">postlari</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-xl">
              Yangiliklar, e’lonlar, dars materiallari va qiziqarli kontent — barcha o‘quvchilar uchun ochiq. Kirish yoki ro‘yxatdan o‘tish shart emas.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl border border-white/90 bg-white/75 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-white shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Yangilash
          </button>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Postlardan qidirish..."
              className="w-full rounded-xl border border-white/90 bg-white/75 pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:ring-4 focus:ring-sky-500/15"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/90 bg-white/60 p-1">
            {(['all', 'text', 'image', 'video', 'file'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === k ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                {k === 'all' ? 'Barchasi' : kindLabel(k)}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-5 py-4 text-sm text-rose-700">{error}</div>
      ) : null}

      {loading && posts.length === 0 ? (
        <div className="grid gap-5">
          {[1, 2].map((i) => <div key={i} className="rounded-[1.75rem] border border-white/80 bg-white/50 backdrop-blur-xl h-44 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[2rem] border border-white/80 bg-white/55 backdrop-blur-2xl p-12 text-center shadow-sm">
          <Sparkles className="w-10 h-10 text-indigo-400 mx-auto" />
          <p className="mt-3 text-base font-bold text-slate-900">Hozircha postlar yo‘q</p>
          <p className="mt-1 text-sm text-slate-500">Administrator birinchi postni joylashtirganda shu yerda ko‘rinadi.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          <AnimatePresence initial={false}>
            {filtered.map((p, idx) => {
              const yt = p.kind === 'video' && p.media_url ? youtubeEmbed(p.media_url) : null;
              const directVideo = p.kind === 'video' && p.media_url && isVideoUrl(p.media_url);
              return (
                <motion.article
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.04, 0.24), duration: 0.32 }}
                  className="relative isolate overflow-hidden rounded-[1.85rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_28px_70px_-40px_rgba(30,50,130,.4),inset_0_1px_0_rgba(255,255,255,.95)]"
                >
                  <div aria-hidden className="pointer-events-none absolute -top-16 -right-12 h-44 w-44 rounded-full bg-gradient-to-br from-sky-300/25 to-violet-300/25 blur-3xl" />
                  <div className="relative p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.pinned ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            <Pin className="w-3 h-3" /> Mahkamlangan
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50/90 border border-sky-200/80 px-2.5 py-1 text-[11px] font-semibold text-sky-800">
                          {kindIcon(p.kind)} {kindLabel(p.kind)}
                        </span>
                        <span className="text-[11px] text-slate-500">{formatDate(p.created_at)}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 bg-white/70 border border-white/90 px-2.5 py-1 rounded-full">
                        {p.authorName}
                      </span>
                    </div>

                    {p.title ? (
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">{p.title}</h2>
                    ) : null}
                    {p.body ? (
                      <p className="mt-2 text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-wrap">{p.body}</p>
                    ) : null}

                    {p.kind === 'image' && p.media_url ? (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-white/90 bg-white/60 shadow-sm">
                        <img
                          src={resolveUrl(p.media_url)}
                          alt={p.title || p.media_name || 'Post rasmi'}
                          className="block w-full max-h-[520px] object-contain bg-slate-50"
                          loading="lazy"
                        />
                      </div>
                    ) : null}

                    {p.kind === 'video' && p.media_url ? (
                      <div className="mt-4 overflow-hidden rounded-2xl border border-white/90 bg-slate-900 shadow-sm" style={{ aspectRatio: '16 / 9' }}>
                        {yt ? (
                          <iframe src={yt} title={p.title || 'Video'} className="w-full h-full" allowFullScreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" />
                        ) : directVideo ? (
                          <video src={resolveUrl(p.media_url)} controls className="w-full h-full object-contain" preload="metadata" />
                        ) : (
                          <iframe src={resolveUrl(p.media_url)} title={p.title || 'Video'} className="w-full h-full" allowFullScreen />
                        )}
                      </div>
                    ) : null}

                    {p.kind === 'file' && p.media_url ? (
                      <a
                        href={resolveUrl(p.media_url)}
                        target="_blank"
                        rel="noreferrer"
                        download={p.media_name || undefined}
                        className="mt-4 flex items-center gap-3 rounded-2xl border border-white/90 bg-white/80 hover:bg-white p-4 transition-all shadow-sm group"
                      >
                        <span className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md">
                          <FileText className="w-5 h-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-slate-900 truncate">{p.media_name || 'Faylni yuklab olish'}</span>
                          <span className="block text-[11px] text-slate-500">Bosib ochish yoki yuklab olish</span>
                        </span>
                        <Download className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                      </a>
                    ) : null}

                    {/* Reactions bar */}
                    <div className="mt-5 pt-4 border-t border-slate-200/60 flex flex-wrap items-center gap-2">
                      {EMOJIS.map((e) => {
                        const count = p.reactions?.[e.key] || 0;
                        const active = (p.myReactions || []).includes(e.key);
                        return (
                          <motion.button
                            key={e.key}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            disabled={reactingId === p.id}
                            onClick={() => react(p.id, e.key)}
                            title={e.label}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-all ${
                              active
                                ? 'bg-indigo-600 border-indigo-600 text-white shadow-[0_8px_18px_-8px_rgba(79,70,229,.7)]'
                                : 'bg-white/75 border-white/90 text-slate-700 hover:bg-white hover:border-indigo-200'
                            }`}
                          >
                            <span className="text-sm leading-none">{e.emoji}</span>
                            <span className="tabular-nums">{count}</span>
                          </motion.button>
                        );
                      })}
                      <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
                        {p.totalReactions || 0} ta reaksiya
                      </span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
