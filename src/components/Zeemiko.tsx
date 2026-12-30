import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, resolveUrl } from '../lib/api';
import type { SchoolClass, SessionUser, StudentUser } from '../types';
import { StudentAuth } from './StudentAuth';

const LOGO_URL = 'https://pnimkefsxprzvgkjnzfm.supabase.co/storage/v1/object/public/rasmlar_uchun_test_platforma/zeemiko/zeemiko_logo.png';
const LOADING_VIDEO = 'https://pnimkefsxprzvgkjnzfm.supabase.co/storage/v1/object/public/rasmlar_uchun_test_platforma/zeemiko/zeemiko_loading.mp4';

interface ZeeUser {
  id: number;
  name: string;
  role: string;
  className: string;
  subjectNames?: string[];
}
interface ZeePost {
  id: number;
  body: string;
  image_url: string;
  created_at: string;
  author: ZeeUser;
  likeCount: number;
  liked: boolean;
}
interface Conversation {
  id: number;
  other: ZeeUser;
  lastMessage: string;
  lastAt: string;
  unread: number;
}
interface ZeeMessage {
  id: number;
  conversationId: number;
  senderId: number;
  text: string;
  created_at: string;
  read_at: string | null;
}

type Tab = 'feed' | 'chats' | 'people';

export function Zeemiko({
  user,
  classes,
  onBack,
  onLogin,
}: {
  user: SessionUser | null;
  classes: SchoolClass[];
  onBack: () => void;
  onLogin: (u: StudentUser) => void;
}) {
  const [introPlays, setIntroPlays] = useState(0);
  const [introDone, setIntroDone] = useState(false);

  // login gate: allow students (and teachers via existing session)
  const authed = !!user && (user.role === 'student' || user.role === 'teacher');

  const onVideoEnd = () => {
    setIntroPlays((p) => {
      const next = p + 1;
      if (next >= 2) setIntroDone(true);
      return next;
    });
  };

  return (
    <div className="relative min-h-[calc(100vh-65px)]">
      {!introDone ? (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#0b1230] text-white p-6">
          <div className="w-full max-w-sm flex flex-col items-center gap-6">
            <img src={LOGO_URL} alt="ZEEMIKO" className="h-20 w-auto object-contain drop-shadow-[0_10px_30px_rgba(99,102,241,.6)]" />
            <video
              key={introPlays}
              src={LOADING_VIDEO}
              autoPlay
              playsInline
              muted
              onEnded={onVideoEnd}
              onError={onVideoEnd}
              className="w-64 h-64 object-contain rounded-3xl"
            />
            <p className="text-xs text-slate-400">{introPlays + 1} / 2</p>
            <button type="button" onClick={() => setIntroDone(true)} className="text-xs text-slate-400 hover:text-white">
              O‘tkazib yuborish
            </button>
          </div>
        </div>
      ) : null}

      {introDone && !authed ? (
        <div className="max-w-lg mx-auto px-4 py-10">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-sm mb-5">
            <ArrowLeft className="w-3.5 h-3.5" /> Orqaga
          </button>
          <div className="text-center mb-6">
            <img src={LOGO_URL} alt="ZEEMIKO" className="h-24 mx-auto object-contain" />
            <p className="mt-2 text-sm text-slate-600">Ijtimoiy tarmoq · Xabarlar va postlar uchun kiring</p>
          </div>
          <StudentAuth classes={classes} onSuccess={onLogin} />
        </div>
      ) : introDone && authed ? (
        <ZeemikoApp user={user} onBack={onBack} />
      ) : null}
    </div>
  );
}

function ZeemikoApp({ user, onBack }: { user: SessionUser; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('feed');
  const [posts, setPosts] = useState<ZeePost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [posting, setPosting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [people, setPeople] = useState<ZeeUser[]>([]);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<number | null>(null);
  const [messages, setMessages] = useState<ZeeMessage[]>([]);
  const [msgText, setMsgText] = useState('');
  const [unread, setUnread] = useState(0);

  const loadPosts = useCallback(async () => {
    try {
      const d = await apiRequest<{ posts: ZeePost[] }>('/api/zee/posts');
      setPosts(d.posts || []);
    } catch (e: any) { setError(e?.message || 'Postlarni yuklab bo`lmadi.'); }
    finally { setPostsLoading(false); }
  }, []);

  const loadConvs = useCallback(async () => {
    try {
      const d = await apiRequest<{ conversations: Conversation[] }>('/api/zee/conversations');
      setConvs(d.conversations || []);
    } catch { /* ignore */ }
  }, []);

  const loadPeople = useCallback(async () => {
    try {
      const d = await apiRequest<{ people: ZeeUser[] }>(`/api/zee/people?q=${encodeURIComponent(peopleQuery)}`);
      setPeople(d.people || []);
    } catch { /* ignore */ }
  }, [peopleQuery]);

  const loadUnread = useCallback(async () => {
    try { const d = await apiRequest<{ unread: number }>('/api/zee/unread'); setUnread(d.unread || 0); } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadPosts(); loadConvs(); loadUnread(); }, [loadPosts, loadConvs, loadUnread]);
  useEffect(() => { if (tab === 'people') loadPeople(); }, [tab, loadPeople]);

  const loadMessages = useCallback(async (convId: number, after?: number) => {
    try {
      const q = after ? `?after=${after}` : '';
      const d = await apiRequest<{ messages: ZeeMessage[] }>(`/api/zee/conversations/${convId}/messages${q}`);
      if (after) setMessages((prev) => [...prev, ...(d.messages || [])]);
      else setMessages(d.messages || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (activeConv == null) return;
    loadMessages(activeConv);
    const t = setInterval(() => {
      setMessages((prev) => {
        const lastId = prev.length ? prev[prev.length - 1].id : undefined;
        loadMessages(activeConv, lastId);
        return prev;
      });
      loadConvs();
    }, 3500);
    return () => clearInterval(t);
  }, [activeConv, loadMessages, loadConvs]);

  useEffect(() => {
    const t = setInterval(() => { loadUnread(); if (tab === 'chats') loadConvs(); }, 6000);
    return () => clearInterval(t);
  }, [loadUnread, loadConvs, tab]);

  const uploadImage = async (file: File) => {
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const d = await apiRequest<{ image_url: string }>('/api/zee/upload-image', { method: 'POST', body: fd });
      setImageUrl(d.image_url);
    } catch (e: any) { setError(e?.message || 'Rasm yuklanmadi.'); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const createPost = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !imageUrl) return;
    setPosting(true);
    setError('');
    try {
      await apiRequest('/api/zee/posts', { method: 'POST', body: JSON.stringify({ body: body.trim(), image_url: imageUrl }) });
      setBody(''); setImageUrl('');
      await loadPosts();
    } catch (err: any) { setError(err?.message || 'Post yuborilmadi.'); }
    finally { setPosting(false); }
  };

  const toggleLike = async (postId: number) => {
    try {
      await apiRequest(`/api/zee/posts/${postId}`, { method: 'POST' });
      setPosts((prev) => prev.map((p) => p.id === postId
        ? { ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) } : p));
    } catch { /* ignore */ }
  };

  const openChat = async (userId: number) => {
    try {
      const d = await apiRequest<{ conversation: Conversation }>('/api/zee/conversations', {
        method: 'POST', body: JSON.stringify({ userId }),
      });
      setTab('chats');
      setActiveConv(d.conversation.id);
      loadConvs();
    } catch (e: any) { setError(e?.message || 'Suhbat ochilmadi.'); }
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (activeConv == null || !msgText.trim()) return;
    const text = msgText.trim();
    setMsgText('');
    try {
      const d = await apiRequest<{ message: ZeeMessage }>(`/api/zee/conversations/${activeConv}/messages`, {
        method: 'POST', body: JSON.stringify({ text }),
      });
      setMessages((prev) => [...prev, d.message]);
      loadConvs();
    } catch (err: any) { setError(err?.message || 'Xabar yuborilmadi.'); }
  };

  const activeInfo = convs.find((c) => c.id === activeConv)?.other;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header with logo top-left */}
      <div className="relative isolate overflow-hidden rounded-[2rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_30px_80px_-40px_rgba(30,50,130,.45),inset_0_1px_0_rgba(255,255,255,.95)] px-5 sm:px-7 py-5 flex flex-wrap items-center justify-between gap-4">
        <div aria-hidden className="pointer-events-none absolute -top-16 -left-10 h-44 w-44 rounded-full bg-gradient-to-br from-violet-400/30 to-rose-400/25 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <img src={LOGO_URL} alt="ZEEMIKO" className="h-11 w-auto object-contain" />
          <div className="h-8 w-px bg-slate-300/70 hidden sm:block" />
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-sm">
            <ArrowLeft className="w-3.5 h-3.5" /> Orqaga
          </button>
        </div>
        <div className="relative flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 bg-white/70 border border-white/90 px-3 py-1.5 rounded-xl">{user.fullName}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/85 bg-white/55 backdrop-blur-xl p-1.5">
        {([
          ['feed', 'Lenta', Sparkles],
          ['chats', `Xabarlar${unread ? ` (${unread})` : ''}`, MessageCircle],
          ['people', 'Odamlar', Users],
        ] as const).map(([k, label, Icon]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
              tab === k ? 'bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] text-white shadow-md' : 'text-slate-600 hover:bg-white/80'
            }`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      {/* FEED */}
      {tab === 'feed' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          <div className="space-y-5">
            {postsLoading ? <div className="rounded-2xl bg-white/50 backdrop-blur-xl h-40 animate-pulse" /> : posts.length === 0 ? (
              <div className="rounded-[1.75rem] border border-white/80 bg-white/55 backdrop-blur-xl p-12 text-center text-sm text-slate-500">
                Hali post yo‘q. Birinchi postni o‘ng tomondan yozing.
              </div>
            ) : posts.map((p) => (
              <motion.article key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="relative overflow-hidden rounded-[1.65rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] p-5 sm:p-6">
                <div className="flex items-center gap-3 mb-3">
                  <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 via-indigo-500 to-rose-500 text-white font-bold flex items-center justify-center shadow-md">
                    {(p.author?.name || '?').slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{p.author?.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.author?.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}{p.author?.className ? ` · ${p.author.className}` : ''} · {new Date(p.created_at).toLocaleString('uz-UZ')}
                    </p>
                  </div>
                </div>
                {p.body ? <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{p.body}</p> : null}
                {p.image_url ? (
                  <img src={resolveUrl(p.image_url)} alt="Post rasmi" className="mt-3 w-full max-h-[460px] object-contain rounded-2xl border border-white/90 bg-slate-50" loading="lazy" />
                ) : null}
                <div className="mt-4 pt-3 border-t border-slate-200/60">
                  <button type="button" onClick={() => toggleLike(p.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${p.liked ? 'bg-rose-500 border-rose-500 text-white shadow-md' : 'bg-white/80 border-white/90 text-slate-600 hover:text-rose-600'}`}>
                    <Heart className={`w-4 h-4 ${p.liked ? 'fill-white' : ''}`} /> {p.likeCount}
                  </button>
                </div>
              </motion.article>
            ))}
          </div>

          {/* Composer */}
          <form onSubmit={createPost} className="lg:sticky lg:top-4 rounded-[1.65rem] border border-white/85 bg-white/65 backdrop-blur-2xl p-5 shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Yangi post</h3>
            <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Nima deb o‘ylayapsiz?" className="w-full rounded-xl border border-slate-200 bg-white/85 p-3 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); }} />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4 text-sky-600" />}
              {uploading ? 'Yuklanmoqda...' : 'Rasm qo‘shish'}
            </button>
            {imageUrl ? (
              <div className="relative">
                <img src={resolveUrl(imageUrl)} alt="Preview" className="max-h-40 rounded-xl border border-slate-200 object-contain" />
                <button type="button" onClick={() => setImageUrl('')} className="absolute right-2 top-2 rounded-lg bg-slate-900/70 p-1 text-white" aria-label="Olib tashlash"><X className="w-3.5 h-3.5" /></button>
              </div>
            ) : null}
            <button type="submit" disabled={posting || uploading || (!body.trim() && !imageUrl)}
              className="w-full rounded-xl bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50">
              {posting ? 'Yuborilmoqda...' : 'Post qo‘yish'}
            </button>
          </form>
        </div>
      ) : null}

      {/* CHATS */}
      {tab === 'chats' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
          <div className="rounded-[1.5rem] border border-white/85 bg-white/60 backdrop-blur-2xl p-3 space-y-1 max-h-[70vh] overflow-y-auto">
            <p className="text-xs font-bold text-slate-700 px-2 py-2">Suhbatlar ({convs.length})</p>
            {convs.length === 0 ? <p className="text-xs text-slate-500 px-2 py-4">Hali suhbat yo‘q. «Odamlar» dan boshlang.</p> : convs.map((c) => (
              <button key={c.id} type="button" onClick={() => setActiveConv(c.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${activeConv === c.id ? 'bg-indigo-600 text-white' : 'hover:bg-white/80'}`}>
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${activeConv === c.id ? 'bg-white/20' : 'bg-gradient-to-br from-violet-500 to-rose-500 text-white'}`}>
                  {(c.other?.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold truncate">{c.other?.name}</span>
                  <span className={`block text-[11px] truncate ${activeConv === c.id ? 'text-blue-100' : 'text-slate-500'}`}>{c.lastMessage || 'Xabar yo‘q'}</span>
                </span>
                {c.unread > 0 ? <span className="rounded-full bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5">{c.unread}</span> : null}
              </button>
            ))}
          </div>

          <div className="rounded-[1.5rem] border border-white/85 bg-white/60 backdrop-blur-2xl flex flex-col min-h-[460px] max-h-[72vh] overflow-hidden">
            {activeConv == null ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-2 p-6">
                <MessageCircle className="w-10 h-10 text-indigo-300" />
                <p className="text-sm">Suhbat tanlang yoki «Odamlar» dan yangi boshlang</p>
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200/60 flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-rose-500 text-white font-bold flex items-center justify-center">
                    {(activeInfo?.name || '?').slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{activeInfo?.name}</p>
                    <p className="text-[11px] text-slate-500">{activeInfo?.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}{activeInfo?.className ? ` · ${activeInfo.className}` : ''}</p>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {messages.map((m) => {
                    const mine = m.senderId === ('userId' in user ? user.userId : (user as any).id);
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${mine ? 'bg-gradient-to-r from-[#2346a5] to-[#6a5cff] text-white rounded-br-md' : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-md'}`}>
                          <p className="whitespace-pre-wrap">{m.text}</p>
                          <p className={`text-[10px] mt-1 ${mine ? 'text-blue-100' : 'text-slate-400'}`}>{new Date(m.created_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={sendMessage} className="p-3 border-t border-slate-200/60 flex items-center gap-2">
                  <input type="text" value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Xabar yozing..." className="flex-1 rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
                  <button type="submit" disabled={!msgText.trim()} className="rounded-xl bg-gradient-to-r from-[#2346a5] to-[#6a5cff] p-2.5 text-white shadow-md disabled:opacity-50" aria-label="Yuborish">
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* PEOPLE */}
      {tab === 'people' ? (
        <div className="rounded-[1.65rem] border border-white/85 bg-white/60 backdrop-blur-2xl p-5 space-y-4">
          <input type="text" value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)} placeholder="O‘quvchi yoki o‘qituvchi qidirish..." className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {people.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/90 bg-white/75 p-3">
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-rose-500 text-white font-bold flex items-center justify-center shrink-0">
                  {(p.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{p.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}{p.className ? ` · ${p.className}` : ''}</p>
                </div>
                <button type="button" onClick={() => openChat(p.id)} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white shrink-0">Xabar</button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
