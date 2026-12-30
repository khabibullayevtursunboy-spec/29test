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
  Eye,
  MessageSquare,
  User as UserIcon,
  Camera,
  Check,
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
  nick?: string;
  displayName?: string;
  avatar_url?: string;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
}
interface ZeePost {
  id: number;
  body: string;
  image_url: string;
  created_at: string;
  author: ZeeUser;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  viewCount: number;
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
  const myId = ('userId' in user && user.userId) ? user.userId : ('studentId' in user ? user.studentId : 0);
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

  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);

  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [editProfile, setEditProfile] = useState(false);
  const [editNick, setEditNick] = useState('');
  const avatarRef = useRef<HTMLInputElement | null>(null);

  const loadPosts = useCallback(async () => {
    try {
      const d = await apiRequest<{ posts: ZeePost[] }>('/api/zee/posts');
      setPosts(d.posts || []);
    } catch (e: any) { setError(e?.message || 'Postlarni yuklab bo`lmadi.'); }
    finally { setPostsLoading(false); }
  }, []);

  const loadConvs = useCallback(async () => {
    try { const d = await apiRequest<{ conversations: Conversation[] }>('/api/zee/conversations'); setConvs(d.conversations || []); } catch { /* ignore */ }
  }, []);

  const loadPeople = useCallback(async () => {
    try { const d = await apiRequest<{ people: ZeeUser[] }>(`/api/zee/people?q=${encodeURIComponent(peopleQuery)}`); setPeople(d.people || []); } catch { /* ignore */ }
  }, [peopleQuery]);

  const loadUnread = useCallback(async () => {
    try { const d = await apiRequest<{ unread: number }>('/api/zee/unread'); setUnread(d.unread || 0); } catch { /* ignore */ }
  }, []);

  const loadProfile = useCallback(async (uid: number) => {
    setProfileLoading(true);
    try {
      const d = await apiRequest(`/api/zee/profile/${uid}`);
      setProfileData(d);
      setEditNick(d.profile?.nick || '');
    } catch (e: any) { setError(e?.message || 'Profil yuklanmadi.'); }
    finally { setProfileLoading(false); }
  }, []);

  useEffect(() => { loadPosts(); loadConvs(); loadUnread(); }, [loadPosts, loadConvs, loadUnread]);
  useEffect(() => { if (tab === 'people') loadPeople(); }, [tab, loadPeople]);
  useEffect(() => { if (profileUserId != null) loadProfile(profileUserId); }, [profileUserId, loadProfile]);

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
      setMessages((prev) => { const lastId = prev.length ? prev[prev.length - 1].id : undefined; loadMessages(activeConv, lastId); return prev; });
      loadConvs();
    }, 3500);
    return () => clearInterval(t);
  }, [activeConv, loadMessages, loadConvs]);

  useEffect(() => {
    const t = setInterval(() => { loadUnread(); if (tab === 'chats') loadConvs(); }, 6000);
    return () => clearInterval(t);
  }, [loadUnread, loadConvs, tab]);

  const openComments = async (postId: number) => {
    if (commentsFor === postId) { setCommentsFor(null); return; }
    setCommentsFor(postId);
    setCommentLoading(true);
    try {
      const d = await apiRequest(`/api/zee/posts/${postId}/comments`);
      setComments(d.comments || []);
      setPosts((prev) => prev.map((p) => p.id === postId ? { ...p, viewCount: d.viewCount ?? p.viewCount } : p));
    } catch (e: any) { setError(e?.message || 'Izohlarni yuklab bo`lmadi.'); }
    finally { setCommentLoading(false); }
  };

  const addComment = async (e: FormEvent) => {
    e.preventDefault();
    if (commentsFor == null || !commentText.trim()) return;
    try {
      const d = await apiRequest(`/api/zee/posts/${commentsFor}/comments`, { method: 'POST', body: JSON.stringify({ text: commentText.trim() }) });
      setComments((prev) => [...prev, d.comment]);
      setPosts((prev) => prev.map((p) => p.id === commentsFor ? { ...p, commentCount: d.commentCount, viewCount: d.viewCount } : p));
      setCommentText('');
    } catch (err: any) { setError(err?.message || 'Izoh yuborilmadi.'); }
  };

  const deleteComment = async (cid: number) => {
    if (commentsFor == null) return;
    try {
      await apiRequest(`/api/zee/posts/${commentsFor}/comments?id=${cid}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== cid));
      setPosts((prev) => prev.map((p) => p.id === commentsFor ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p));
    } catch { /* ignore */ }
  };

  const toggleFollow = async (uid: number) => {
    try {
      const d = await apiRequest(`/api/zee/profile/${uid}/follow`, { method: 'POST' });
      if (profileData && profileData.profile?.id === uid) {
        setProfileData({ ...profileData, isFollowing: d.following,
          profile: { ...profileData.profile, followersCount: d.followersCount, followingCount: d.followingCount } });
      }
      loadPeople();
    } catch (e: any) { setError(e?.message || 'Obuna bajarilmadi.'); }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/zee/profile/${myId}`, { method: 'PUT', body: JSON.stringify({ nick: editNick.trim() }) });
      setEditProfile(false);
      loadProfile(myId);
      loadPosts();
    } catch (err: any) { setError(err?.message || 'Profil saqlanmadi.'); }
  };

  const uploadAvatar = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('image', file);
      await apiRequest('/api/zee/upload-avatar', { method: 'POST', body: fd });
      loadProfile(myId); loadPosts();
    } catch (e: any) { setError(e?.message || 'Avatar yuklanmadi.'); }
    finally { setUploading(false); if (avatarRef.current) avatarRef.current.value = ''; }
  };

  const uploadImage = async (file: File) => {
    setUploading(true); setError('');
    try {
      const fd = new FormData(); fd.append('image', file);
      const d = await apiRequest<{ image_url: string }>('/api/zee/upload-image', { method: 'POST', body: fd });
      setImageUrl(d.image_url);
    } catch (e: any) { setError(e?.message || 'Rasm yuklanmadi.'); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const createPost = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !imageUrl) return;
    setPosting(true); setError('');
    try {
      await apiRequest('/api/zee/posts', { method: 'POST', body: JSON.stringify({ body: body.trim(), image_url: imageUrl }) });
      setBody(''); setImageUrl(''); await loadPosts();
    } catch (err: any) { setError(err?.message || 'Post yuborilmadi.'); }
    finally { setPosting(false); }
  };

  const toggleLike = async (postId: number) => {
    try {
      await apiRequest(`/api/zee/posts/${postId}`, { method: 'POST' });
      setPosts((prev) => prev.map((p) => p.id === postId ? { ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) } : p));
    } catch { /* ignore */ }
  };

  const openChat = async (targetId: number) => {
    try {
      const d = await apiRequest<{ conversation: Conversation }>('/api/zee/conversations', { method: 'POST', body: JSON.stringify({ userId: targetId }) });
      setTab('chats'); setActiveConv(d.conversation.id); loadConvs();
    } catch (e: any) { setError(e?.message || 'Suhbat ochilmadi.'); }
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (activeConv == null || !msgText.trim()) return;
    const text = msgText.trim(); setMsgText('');
    try {
      const d = await apiRequest<{ message: ZeeMessage }>(`/api/zee/conversations/${activeConv}/messages`, { method: 'POST', body: JSON.stringify({ text }) });
      setMessages((prev) => [...prev, d.message]); loadConvs();
    } catch (err: any) { setError(err?.message || 'Xabar yuborilmadi.'); }
  };

  const activeInfo = convs.find((c) => c.id === activeConv)?.other;
  const Avatar = ({ info, size = 'w-10 h-10' }: { info?: ZeeUser; size?: string }) => (
    info?.avatar_url
      ? <img src={resolveUrl(info.avatar_url)} alt={info.displayName || info.name} className={`${size} rounded-full object-cover border-2 border-white shadow-sm shrink-0`} />
      : <span className={`${size} rounded-full bg-gradient-to-br from-violet-500 via-indigo-500 to-rose-500 text-white font-bold flex items-center justify-center shadow-sm shrink-0`}>{(info?.displayName || info?.name || '?').slice(0, 1).toUpperCase()}</span>
  );


  const PostCard = ({ p }: { p: ZeePost }) => (
    <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-[1.65rem] border border-white/85 bg-white/60 backdrop-blur-2xl shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)] p-5 sm:p-6">
      <button type="button" onClick={() => { setProfileUserId(p.author?.id || null); setTab('feed'); }} className="flex items-center gap-3 mb-3 text-left w-full">
        <Avatar info={p.author} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 truncate">{p.author?.displayName || p.author?.name}</p>
          <p className="text-[11px] text-slate-500">@{p.author?.nick || (p.author?.role === 'teacher' ? 'teacher' : 'student')} · {new Date(p.created_at).toLocaleString('uz-UZ')}</p>
        </div>
      </button>
      {p.body ? <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{p.body}</p> : null}
      {p.image_url ? <img src={resolveUrl(p.image_url)} alt="Post rasmi" className="mt-3 w-full max-h-[460px] object-contain rounded-2xl border border-white/90 bg-slate-50" loading="lazy" /> : null}
      <div className="mt-4 pt-3 border-t border-slate-200/60 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => toggleLike(p.id)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${p.liked ? 'bg-rose-500 border-rose-500 text-white shadow-md' : 'bg-white/80 border-white/90 text-slate-600 hover:text-rose-600'}`}>
          <Heart className={`w-4 h-4 ${p.liked ? 'fill-white' : ''}`} /> {p.likeCount}
        </button>
        <button type="button" onClick={() => openComments(p.id)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all ${commentsFor === p.id ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white/80 border-white/90 text-slate-600 hover:text-indigo-600'}`}>
          <MessageSquare className="w-4 h-4" /> {p.commentCount}
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 ml-auto">
          <Eye className="w-4 h-4" /> {p.viewCount}
        </span>
      </div>
      {commentsFor === p.id ? (
        <div className="mt-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 p-3.5 space-y-3">
          {commentLoading ? <p className="text-xs text-slate-500">Yuklanmoqda...</p> : null}
          {comments.length === 0 && !commentLoading ? <p className="text-xs text-slate-500">Hali izoh yo‘q. Birinchi bo‘lib yozing.</p> : null}
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5">
                <Avatar info={c.author} size="w-7 h-7" />
                <div className="min-w-0 flex-1 bg-white rounded-xl px-3 py-2 border border-slate-100">
                  <p className="text-[11px] font-bold text-slate-800">{c.author?.displayName || c.author?.name}</p>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{c.text}</p>
                </div>
                {c.canDelete ? <button type="button" onClick={() => deleteComment(c.id)} className="p-1 text-slate-400 hover:text-rose-600"><X className="w-3.5 h-3.5" /></button> : null}
              </div>
            ))}
          </div>
          <form onSubmit={addComment} className="flex items-center gap-2">
            <input type="text" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Izoh yozing..." className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:ring-4 focus:ring-sky-500/15" />
            <button type="submit" disabled={!commentText.trim()} className="rounded-xl bg-indigo-600 p-2 text-white disabled:opacity-50" aria-label="Yuborish"><Send className="w-3.5 h-3.5" /></button>
          </form>
        </div>
      ) : null}
    </motion.article>
  );

  const ProfileView = () => {
    if (!profileData || profileLoading) return <div className="rounded-2xl bg-white/50 h-60 animate-pulse" />;
    const prof = profileData.profile;
    const isMe = profileData.isMe;
    return (
      <div className="space-y-5">
        <div className="relative isolate overflow-hidden rounded-[1.85rem] border border-white/85 bg-white/60 backdrop-blur-2xl p-6 flex flex-wrap items-center gap-6 shadow-[0_24px_60px_-38px_rgba(30,50,130,.4)]">
          <Avatar info={prof} size="w-24 h-24" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">{prof.displayName || prof.name}</h2>
              {isMe ? <button type="button" onClick={() => setEditProfile((v) => !v)} className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">Tahrirlash</button> : null}
              {!isMe ? (
                <button type="button" onClick={() => toggleFollow(prof.id)}
                  className={`rounded-xl px-5 py-2 text-xs font-extrabold flex items-center gap-1.5 transition-all ${profileData.isFollowing ? 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50' : 'bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] text-white shadow-md'}`}>
                  {profileData.isFollowing ? <><Check className="w-3.5 h-3.5" /> Obuna bo‘lingan</> : 'KUZATISH'}
                </button>
              ) : null}
              {!isMe ? <button type="button" onClick={() => openChat(prof.id)} className="rounded-xl border border-white/90 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-white">Xabar</button> : null}
            </div>
            <p className="text-xs text-slate-500">{prof.nick ? `@${prof.nick} · ` : ''}{prof.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}{prof.className ? ` · ${prof.className}` : ''}</p>
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <span><strong className="text-slate-900 tabular-nums">{prof.postsCount ?? profileData.posts.length}</strong> post</span>
              <button type="button" onClick={() => document.getElementById('zee-followers')?.scrollIntoView({ behavior: 'smooth' })}><strong className="text-slate-900 tabular-nums">{prof.followersCount ?? 0}</strong> obunachilar</button>
              <span><strong className="text-slate-900 tabular-nums">{prof.followingCount ?? 0}</strong> obunalar</span>
            </div>
          </div>
          {isMe ? (
            <div className="flex flex-col items-center gap-1.5">
              <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar(f); }} />
              <button type="button" disabled={uploading} onClick={() => avatarRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl border border-white/90 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white disabled:opacity-50">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />} Avatar
              </button>
            </div>
          ) : null}
        </div>

        {isMe && editProfile ? (
          <form onSubmit={saveProfile} className="rounded-2xl border border-white/85 bg-white/65 backdrop-blur-xl p-5 space-y-3">
            <p className="text-sm font-bold text-slate-900">Profilni tahrirlash</p>
            <div><label className="block text-xs font-semibold text-slate-700 mb-1">Nik neymi (unique)</label>
              <input type="text" value={editNick} onChange={(e) => setEditNick(e.target.value.toLowerCase())} placeholder="masalan: jasur_uz" className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" /></div>
            <div className="flex gap-2">
              <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white">Saqlash</button>
              <button type="button" onClick={() => setEditProfile(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700">Bekor</button>
            </div>
          </form>
        ) : null}

        <div>
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">{isMe ? 'Mening postlarim' : 'Postlari'} ({profileData.posts.length})</h3>
          {profileData.posts.length === 0 ? <div className="rounded-2xl bg-white/50 p-8 text-center text-sm text-slate-500">Post yo‘q</div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profileData.posts.map((p: ZeePost) => (
                <div key={p.id} className="rounded-2xl border border-white/85 bg-white/60 backdrop-blur-xl p-4 space-y-2">
                  {p.image_url ? <img src={resolveUrl(p.image_url)} alt="Post" className="w-full max-h-56 object-contain rounded-xl bg-slate-50" /> : null}
                  {p.body ? <p className="text-sm text-slate-800 whitespace-pre-wrap line-clamp-6">{p.body}</p> : null}
                  <div className="flex items-center gap-3 text-xs text-slate-500 pt-1 border-t border-slate-200/60">
                    <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> {p.likeCount}</span>
                    <span className="inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {p.commentCount}</span>
                    <span className="inline-flex items-center gap-1 ml-auto"><Eye className="w-3.5 h-3.5" /> {p.viewCount}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div id="zee-followers" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/85 bg-white/60 backdrop-blur-xl p-4 space-y-2">
            <h4 className="text-sm font-extrabold text-slate-900">Obunachilar ({profileData.followers.length})</h4>
            {profileData.followers.length === 0 ? <p className="text-xs text-slate-500">Yo‘q</p> : profileData.followers.map((f: ZeeUser) => (
              <button key={f.id} type="button" onClick={() => setProfileUserId(f.id)} className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-white/80 text-left">
                <Avatar info={f} size="w-8 h-8" />
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-slate-900 truncate">{f.displayName || f.name}</span><span className="block text-[10px] text-slate-500">{f.nick ? '@' + f.nick : f.className || f.role}</span></span>
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-white/85 bg-white/60 backdrop-blur-xl p-4 space-y-2">
            <h4 className="text-sm font-extrabold text-slate-900">Obuna bo‘lganlar ({profileData.following.length})</h4>
            {profileData.following.length === 0 ? <p className="text-xs text-slate-500">Yo‘q</p> : profileData.following.map((f: ZeeUser) => (
              <button key={f.id} type="button" onClick={() => setProfileUserId(f.id)} className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-white/80 text-left">
                <Avatar info={f} size="w-8 h-8" />
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-slate-900 truncate">{f.displayName || f.name}</span><span className="block text-[10px] text-slate-500">{f.nick ? '@' + f.nick : f.className || f.role}</span></span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };


  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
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
          <button type="button" onClick={() => { setProfileUserId(myId); setTab('feed'); }} className="inline-flex items-center gap-2 rounded-xl border border-white/90 bg-white/75 hover:bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
            <Avatar info={{ id: myId, name: user.fullName }} size="w-6 h-6" /> {user.fullName}
          </button>
        </div>
      </div>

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
        <button type="button" onClick={() => { setProfileUserId(myId); setTab('feed'); }}
          className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            profileUserId === myId && tab === 'feed' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-600 hover:bg-white/80'
          }`}>
          <UserIcon className="w-4 h-4" /> Profilim
        </button>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      {tab === 'feed' ? (profileUserId != null ? (
        <div className="space-y-4">
          <button type="button" onClick={() => setProfileUserId(null)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900"><ArrowLeft className="w-3.5 h-3.5" /> Lentaga qaytish</button>
          <ProfileView />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          <div className="space-y-5">
            {postsLoading ? <div className="rounded-2xl bg-white/50 backdrop-blur-xl h-40 animate-pulse" /> : posts.length === 0 ? (
              <div className="rounded-[1.75rem] border border-white/80 bg-white/55 backdrop-blur-xl p-12 text-center text-sm text-slate-500">Hali post yo‘q. Birinchi postni o‘ng tomondan yozing.</div>
            ) : posts.map((p) => <PostCard key={p.id} p={p} />)}
          </div>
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
            <button type="submit" disabled={posting || uploading || (!body.trim() && !imageUrl)} className="w-full rounded-xl bg-gradient-to-r from-[#0f1d4a] via-[#2346a5] to-[#6a5cff] py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-50">
              {posting ? 'Yuborilmoqda...' : 'Post qo‘yish'}
            </button>
          </form>
        </div>
      )) : null}

      {tab === 'chats' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
          <div className="rounded-[1.5rem] border border-white/85 bg-white/60 backdrop-blur-2xl p-3 space-y-1 max-h-[70vh] overflow-y-auto">
            <p className="text-xs font-bold text-slate-700 px-2 py-2">Suhbatlar ({convs.length})</p>
            {convs.length === 0 ? <p className="text-xs text-slate-500 px-2 py-4">Hali suhbat yo‘q. «Odamlar» dan boshlang.</p> : convs.map((c) => (
              <button key={c.id} type="button" onClick={() => setActiveConv(c.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${activeConv === c.id ? 'bg-indigo-600 text-white' : 'hover:bg-white/80'}`}>
                <Avatar info={c.other} size="w-9 h-9" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold truncate">{c.other?.displayName || c.other?.name}</span>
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
                  <Avatar info={activeInfo} size="w-9 h-9" />
                  <div><p className="text-sm font-bold text-slate-900">{activeInfo?.displayName || activeInfo?.name}</p><p className="text-[11px] text-slate-500">{activeInfo?.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}</p></div>
                  {activeInfo ? <button type="button" onClick={() => { setProfileUserId(activeInfo.id); setTab('feed'); }} className="ml-auto text-xs font-semibold text-indigo-700 hover:underline">Profil</button> : null}
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {messages.map((m) => {
                    const mine = m.senderId === myId;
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
                  <button type="submit" disabled={!msgText.trim()} className="rounded-xl bg-gradient-to-r from-[#2346a5] to-[#6a5cff] p-2.5 text-white shadow-md disabled:opacity-50" aria-label="Yuborish"><Send className="w-4 h-4" /></button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'people' ? (
        <div className="rounded-[1.65rem] border border-white/85 bg-white/60 backdrop-blur-2xl p-5 space-y-4">
          <input type="text" value={peopleQuery} onChange={(e) => setPeopleQuery(e.target.value)} placeholder="O‘quvchi yoki o‘qituvchi qidirish..." className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {people.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/90 bg-white/75 p-3">
                <button type="button" onClick={() => { setProfileUserId(p.id); setTab('feed'); }}><Avatar info={p} /></button>
                <button type="button" onClick={() => { setProfileUserId(p.id); setTab('feed'); }} className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-bold text-slate-900 truncate">{p.displayName || p.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{p.nick ? '@' + p.nick + ' · ' : ''}{p.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'}{p.className ? ` · ${p.className}` : ''}</p>
                </button>
                <button type="button" onClick={() => openChat(p.id)} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white shrink-0">Xabar</button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
