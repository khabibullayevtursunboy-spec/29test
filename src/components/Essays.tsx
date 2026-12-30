import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest, resolveUrl } from '../lib/api';
import type { SchoolClass, SessionUser, StudentUser } from '../types';
import { StudentAuth } from './StudentAuth';

const LOGO_URL = 'https://pnimkefsxprzvgkjnzfm.supabase.co/storage/v1/object/public/rasmlar_uchun_test_platforma/zeemiko/zeemiko_logo.png';

interface EssayAuthor { id: number; name: string; nick?: string; displayName?: string; role: string; className?: string; avatar_url?: string; }
interface Essay {
  id: number;
  title: string;
  subject: string;
  body: string;
  image_url: string;
  created_at: string;
  author: EssayAuthor;
  likeCount: number;
  liked: boolean;
  commentCount: number;
}

export function Essays({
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
  const authed = !!user && (user.role === 'student' || user.role === 'teacher');

  if (!authed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white shadow-sm mb-5">
          <ArrowLeft className="w-3.5 h-3.5" /> Orqaga
        </button>
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400 text-white flex items-center justify-center shadow-lg">
            <BookOpen className="w-8 h-8" />
          </div>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">Esse almashish</h2>
          <p className="mt-1 text-sm text-slate-600">Esselarni o‘zaro baholash uchun kiring</p>
        </div>
        <StudentAuth classes={classes} onSuccess={onLogin} />
      </div>
    );
  }

  return <EssaysApp user={user} onBack={onBack} />;
}

function EssaysApp({ user, onBack }: { user: SessionUser; onBack: () => void }) {
  const [essays, setEssays] = useState<Essay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await apiRequest<{ essays: Essay[] }>('/api/essays');
      setEssays(d.essays || []);
    } catch (e: any) { setError(e?.message || 'Esselarni yuklab bo`lmadi.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const uploadImage = async (file: File) => {
    setUploading(true); setError('');
    try {
      const fd = new FormData(); fd.append('image', file);
      const d = await apiRequest<{ image_url: string }>('/api/essays/upload-image', { method: 'POST', body: fd });
      setImageUrl(d.image_url);
    } catch (e: any) { setError(e?.message || 'Rasm yuklanmadi.'); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !imageUrl) return;
    setSaving(true); setError('');
    try {
      await apiRequest('/api/essays', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), subject: subject.trim(), body: body.trim(), image_url: imageUrl }),
      });
      setTitle(''); setSubject(''); setBody(''); setImageUrl('');
      await load();
    } catch (err: any) { setError(err?.message || 'Esse yuborilmadi.'); }
    finally { setSaving(false); }
  };

  const toggleLike = async (id: number) => {
    try {
      await apiRequest(`/api/essays/${id}`, { method: 'POST' });
      setEssays((prev) => prev.map((x) => x.id === id ? { ...x, liked: !x.liked, likeCount: x.likeCount + (x.liked ? -1 : 1) } : x));
    } catch { /* ignore */ }
  };

  const deleteEssay = async (id: number) => {
    try {
      await apiRequest(`/api/essays/${id}`, { method: 'DELETE' });
      setEssays((prev) => prev.filter((x) => x.id !== id));
    } catch (e: any) { setError(e?.message || 'O‘chirib bo`lmadi.'); }
  };

  const openComments = async (id: number) => {
    if (commentsFor === id) { setCommentsFor(null); return; }
    setCommentsFor(id); setCommentLoading(true);
    try {
      const d = await apiRequest(`/api/essays/${id}/comments`);
      setComments(d.comments || []);
    } catch (e: any) { setError(e?.message || 'Izohlarni yuklab bo`lmadi.'); }
    finally { setCommentLoading(false); }
  };

  const addComment = async (e: FormEvent) => {
    e.preventDefault();
    if (commentsFor == null || !commentText.trim()) return;
    try {
      const d = await apiRequest(`/api/essays/${commentsFor}/comments`, { method: 'POST', body: JSON.stringify({ text: commentText.trim() }) });
      setComments((prev) => [...prev, d.comment]);
      setEssays((prev) => prev.map((x) => x.id === commentsFor ? { ...x, commentCount: d.commentCount } : x));
      setCommentText('');
    } catch (err: any) { setError(err?.message || 'Izoh yuborilmadi.'); }
  };

  const deleteComment = async (cid: number) => {
    if (commentsFor == null) return;
    try {
      await apiRequest(`/api/essays/${commentsFor}/comments?id=${cid}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== cid));
      setEssays((prev) => prev.map((x) => x.id === commentsFor ? { ...x, commentCount: Math.max(0, x.commentCount - 1) } : x));
    } catch { /* ignore */ }
  };

  const myId = ('userId' in user && user.userId) ? user.userId : ('studentId' in user ? user.studentId : 0);

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-6">
      {/* Hero */}
      <div className="relative isolate overflow-hidden rounded-[2rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_30px_80px_-40px_rgba(30,50,130,.45),inset_0_1px_0_rgba(255,255,255,.95)] px-5 sm:px-7 py-6 flex flex-wrap items-center justify-between gap-4">
        <div aria-hidden className="pointer-events-none absolute -top-16 -left-10 h-44 w-44 rounded-full bg-gradient-to-br from-amber-300/40 to-rose-300/30 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <img src={LOGO_URL} alt="ZEEMIKO" className="h-10 w-auto object-contain" />
          <div className="h-8 w-px bg-slate-300/70 hidden sm:block" />
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <Sparkles className="w-3 h-3" /> Ijodiy bo‘lim
            </span>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">Esse almashish</h1>
            <p className="text-xs text-slate-500 mt-0.5">Esse yozing yoki daftardagi esseni rasmga olib yuboring — o‘quvchilar o‘zaro fikr bildiradi</p>
          </div>
        </div>
        <button type="button" onClick={onBack} className="relative inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/75 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-white shadow-sm">
          <ArrowLeft className="w-3.5 h-3.5" /> Orqaga
        </button>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="space-y-5">
          {loading ? <div className="rounded-2xl bg-white/50 h-44 animate-pulse" /> : essays.length === 0 ? (
            <div className="rounded-[1.75rem] border border-white/80 bg-white/55 backdrop-blur-xl p-12 text-center text-sm text-slate-500">
              Hali esse yo‘q. Birinchi esseni o‘ng tomondan yuboring.
            </div>
          ) : essays.map((e) => (
            <motion.article key={e.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="relative overflow-hidden rounded-[1.65rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-3">
                <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-rose-500 text-white font-bold flex items-center justify-center shadow-md shrink-0">
                  {(e.author?.displayName || e.author?.name || '?').slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{e.author?.displayName || e.author?.name}</p>
                  <p className="text-[11px] text-slate-500">{e.author?.className ? `${e.author.className} · ` : ''}{new Date(e.created_at).toLocaleString('uz-UZ')}</p>
                </div>
                {e.author?.id === myId || user.role === 'admin' ? (
                  <button type="button" onClick={() => deleteEssay(e.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" aria-label="O‘chirish"><X className="w-4 h-4" /></button>
                ) : null}
              </div>
              {e.title ? <h2 className="text-lg font-extrabold tracking-tight text-slate-900">{e.title}</h2> : null}
              {e.subject ? <span className="inline-block mt-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">{e.subject}</span> : null}
              {e.body ? <p className="mt-3 text-sm text-slate-800 whitespace-pre-wrap leading-7">{e.body}</p> : null}
              {e.image_url ? (
                <div className="mt-3 overflow-hidden rounded-2xl border border-white/90 bg-slate-50">
                  <img src={resolveUrl(e.image_url)} alt="Daftardagi esse" className="block w-full max-h-[600px] object-contain" loading="lazy" />
                </div>
              ) : null}
              <div className="mt-4 pt-3 border-t border-slate-200/60 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => toggleLike(e.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${e.liked ? 'bg-rose-500 border-rose-500 text-white shadow-md' : 'bg-white/80 border-white/90 text-slate-600 hover:text-rose-600'}`}>
                  <Heart className={`w-4 h-4 ${e.liked ? 'fill-white' : ''}`} /> {e.likeCount}
                </button>
                <button type="button" onClick={() => openComments(e.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${commentsFor === e.id ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white/80 border-white/90 text-slate-600 hover:text-indigo-600'}`}>
                  <MessageSquare className="w-4 h-4" /> {e.commentCount} fikr
                </button>
              </div>
              {commentsFor === e.id ? (
                <div className="mt-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 p-3.5 space-y-3">
                  {commentLoading ? <p className="text-xs text-slate-500">Yuklanmoqda...</p> : null}
                  {comments.length === 0 && !commentLoading ? <p className="text-xs text-slate-500">Hali fikr yo‘q. Birinchi bo‘lib yozing.</p> : null}
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2">
                        <div className="min-w-0 flex-1 bg-white rounded-xl px-3 py-2 border border-slate-100">
                          <p className="text-[11px] font-bold text-slate-800">{c.author?.displayName || c.author?.name}</p>
                          <p className="text-xs text-slate-700 whitespace-pre-wrap">{c.text}</p>
                        </div>
                        {c.canDelete ? <button type="button" onClick={() => deleteComment(c.id)} className="p-1 text-slate-400 hover:text-rose-600"><X className="w-3.5 h-3.5" /></button> : null}
                      </div>
                    ))}
                  </div>
                  <form onSubmit={addComment} className="flex items-center gap-2">
                    <input type="text" value={commentText} onChange={(ev) => setCommentText(ev.target.value)} placeholder="Fikringizni yozing..." className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:ring-4 focus:ring-sky-500/15" />
                    <button type="submit" disabled={!commentText.trim()} className="rounded-xl bg-indigo-600 p-2 text-white disabled:opacity-50" aria-label="Yuborish"><Send className="w-3.5 h-3.5" /></button>
                  </form>
                </div>
              ) : null}
            </motion.article>
          ))}
        </div>

        {/* Composer */}
        <form onSubmit={submit} className="lg:sticky lg:top-4 rounded-[1.65rem] border border-white/85 bg-white/65 backdrop-blur-2xl p-5 shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">Esse yuborish</h3>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Sarlavha (ixtiyoriy)</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masalan: Mening yozim" className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fan / mavzu (ixtiyoriy)</label>
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ona tili, Tarix..." className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Esse matni</label>
            <textarea rows={7} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Essengizni shu yerga yozing yoki pastdan daftardan olingan rasmni yuklang..." className="w-full rounded-xl border border-slate-200 bg-white/85 p-3 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); }} />
          <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50/70 px-3.5 py-3 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-60">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            {uploading ? 'Yuklanmoqda...' : 'Daftardagi esseni rasmga olib yuklash'}
          </button>
          {imageUrl ? (
            <div className="relative">
              <img src={resolveUrl(imageUrl)} alt="Esse rasmi" className="max-h-44 w-full rounded-xl border border-slate-200 object-contain bg-slate-50" />
              <button type="button" onClick={() => setImageUrl('')} className="absolute right-2 top-2 rounded-lg bg-slate-900/70 p-1 text-white" aria-label="Olib tashlash"><X className="w-3.5 h-3.5" /></button>
            </div>
          ) : null}
          <button type="submit" disabled={saving || uploading || (!body.trim() && !imageUrl)} className="w-full rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 py-2.5 text-sm font-extrabold text-slate-900 shadow-md disabled:opacity-50">
            {saving ? 'Yuborilmoqda...' : 'Esseni yuborish'}
          </button>
        </form>
      </div>
    </div>
  );
}
