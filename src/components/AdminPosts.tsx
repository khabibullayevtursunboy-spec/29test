import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Pin,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, resolveUrl } from '../lib/api';
import type { PostItem } from '../types';
import { ConfirmModal } from './Modals';

type Kind = PostItem['kind'];

export function AdminPosts() {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<Kind>('text');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaName, setMediaName] = useState('');
  const [pinned, setPinned] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ posts: PostItem[] }>('/api/admin/posts');
      setPosts(data.posts || []);
    } catch (e: any) {
      setError(e?.message || 'Postlarni yuklashda xatolik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setKind('text');
    setMediaUrl('');
    setMediaName('');
    setPinned(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleFile = async (file: File) => {
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind === 'text' ? 'file' : kind);
      const res = await apiRequest<{ url: string; name: string }>('/api/admin/posts/media', {
        method: 'POST', body: fd,
      });
      setMediaUrl(res.url);
      setMediaName(res.name);
      if (kind === 'text') setKind(file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file');
      setMsg({ type: 'ok', text: 'Fayl yuklandi.' });
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Fayl yuklanmadi.' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload = { title: title.trim(), body: body.trim(), kind, media_url: mediaUrl, media_name: mediaName, pinned };
      if (editingId) {
        await apiRequest(`/api/admin/posts/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setMsg({ type: 'ok', text: 'Post yangilandi.' });
      } else {
        await apiRequest('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        setMsg({ type: 'ok', text: 'Post nashr qilindi — barcha o‘quvchilar ko‘rishi mumkin.' });
      }
      reset();
      await load();
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Saqlashda xatolik.' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: PostItem) => {
    setEditingId(p.id);
    setTitle(p.title || '');
    setBody(p.body || '');
    setKind(p.kind);
    setMediaUrl(p.media_url || '');
    setMediaName(p.media_name || '');
    setPinned(!!p.pinned);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/posts/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setMsg({ type: 'ok', text: 'Post o‘chirildi.' });
      await load();
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'O‘chirishda xatolik.' });
    }
  };

  const acceptMap: Record<Kind, string> = {
    text: '',
    image: 'image/*',
    video: 'video/*',
    file: '*/*',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Xabibullayev postlari</h1>
          <p className="text-sm text-slate-500 mt-0.5">Matn, rasm, video yoki fayl joylashtiring — barcha o‘quvchilar kirishsiz ko‘radi va reaksiya qoldiradi</p>
        </div>
        {editingId ? (
          <button type="button" onClick={reset} className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50">
            Yangi postga o‘tish
          </button>
        ) : null}
      </div>

      {msg ? (
        <div className={`p-3.5 rounded-xl border text-sm flex items-center gap-2.5 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" /> <span>{msg.text}</span>
        </div>
      ) : null}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="glass-surface-strong rounded-[1.65rem] p-6 space-y-4 border border-white/90 shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
        <h3 className="text-base font-semibold text-slate-900">{editingId ? 'Postni tahrirlash' : 'Yangi post yaratish'}</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Sarlavha (ixtiyoriy)</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masalan: Yangi o‘quv yili boshlandi" className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Matn</label>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Post matnini kiriting..." className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Turi</label>
            <div className="flex flex-wrap gap-1.5">
              {([['text', 'Matn', MessageSquareText], ['image', 'Rasm', ImageIcon], ['video', 'Video', Film], ['file', 'Fayl', FileText]] as const).map(([k, label, Icon]) => (
                <button key={k} type="button" onClick={() => setKind(k)} className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${kind === k ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="w-4 h-4 accent-slate-900" />
              <Pin className="w-3.5 h-3.5 text-amber-600" /> Yuqorida mahkamlash
            </label>
          </div>
        </div>

        {/* Media upload */}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept={acceptMap[kind]}
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-sky-600" />}
              {uploading ? 'Yuklanmoqda...' : 'Rasm / Video / Fayl tanlash'}
            </button>
            {mediaUrl ? (
              <button type="button" onClick={() => { setMediaUrl(''); setMediaName(''); }} className="text-xs font-medium text-rose-600 hover:text-rose-700">
                Faylni olib tashlash
              </button>
            ) : null}
            <span className="text-[11px] text-slate-500">Maks 40 MB · Supabase Storage’ga yuklanadi</span>
          </div>
          {mediaUrl ? (
            <div className="text-xs text-slate-700">
              <span className="font-semibold">Biriktirilgan:</span> {mediaName || mediaUrl.split('/').pop()}
              {kind === 'image' ? (
                <img src={resolveUrl(mediaUrl)} alt="Preview" className="mt-2 max-h-40 rounded-xl border border-slate-200 object-contain bg-white" />
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button type="submit" disabled={saving || uploading} className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#172d67] via-[#254cae] to-[#3976e8] hover:brightness-110 text-white text-sm font-bold shadow-[0_10px_22px_-12px_rgba(39,80,180,.6)] disabled:opacity-60">
            {saving ? 'Saqlanmoqda...' : editingId ? 'Yangilash' : 'Nashr qilish'}
          </button>
        </div>
      </form>

      {/* Posts list */}
      <div className="space-y-3">
        <h3 className="text-base font-semibold text-slate-900">Nashr qilingan postlar ({posts.length})</h3>
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Yuklanmoqda...</div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Hali post yo‘q. Yuqoridan birinchi postni yarating.</div>
        ) : (
          <AnimatePresence initial={false}>
            {posts.map((p) => (
              <motion.div key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="glass-surface rounded-2xl p-5 border border-white/90 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.pinned ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800"><Pin className="w-3 h-3" /> Mahkamlangan</span> : null}
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">{p.kind}</span>
                    <span className="text-[11px] text-slate-400">{new Date(p.created_at).toLocaleString('uz-UZ')}</span>
                    <span className="text-[11px] text-slate-500">· {p.totalReactions || 0} reaksiya</span>
                  </div>
                  {p.title ? <p className="text-sm font-bold text-slate-900">{p.title}</p> : null}
                  {p.body ? <p className="text-xs text-slate-600 line-clamp-3 whitespace-pre-wrap">{p.body}</p> : null}
                  {p.media_url ? <p className="text-[11px] text-indigo-600 truncate">📎 {p.media_name || p.media_url.split('/').pop()}</p> : null}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => startEdit(p)} className="p-2 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50" aria-label="Tahrirlash">
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(p)} className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50" aria-label="O‘chirish">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      <ConfirmModal
        open={!!deleteTarget}
        title="Postni o‘chirish?"
        message={`"${deleteTarget?.title || 'Bu post'}" o‘chirilsa, barcha o‘quvchilar ko‘rishidan yo‘qoladi.`}
        confirmLabel="Ha, o‘chirish"
        cancelLabel="Bekor qilish"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
