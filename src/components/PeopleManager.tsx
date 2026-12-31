import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Ban,
  CheckCircle2,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ConfirmModal } from './Modals';

interface Person {
  id: number;
  userId?: number;
  first_name?: string;
  last_name?: string;
  fullName?: string;
  username?: string;
  login?: string;
  student_code?: string;
  class_name?: string;
  subjectNames?: string[];
  assignedClasses?: string[];
  is_active: boolean;
  is_approved?: boolean;
}

export function PeopleManager({
  scope,
}: {
  scope: 'admin' | 'teacher';
}) {
  const [students, setStudents] = useState<Person[]>([]);
  const [teachers, setTeachers] = useState<Person[]>([]);
  const [tab, setTab] = useState<'students' | 'teachers'>('students');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'student' | 'teacher'; person: Person; action: 'block' | 'unblock' | 'delete' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      if (scope === 'teacher') {
        const d = await apiRequest<{ students: Person[]; teachers: Person[] }>('/api/teacher/people');
        setStudents(d.students || []);
        setTeachers(d.teachers || []);
      } else {
        const [st, tc] = await Promise.all([
          apiRequest<{ students: Person[] }>('/api/admin/students'),
          apiRequest<{ teachers: Person[] }>('/api/admin/teachers'),
        ]);
        setStudents(st.students || []);
        setTeachers(tc.teachers || []);
      }
    } catch (e: any) {
      setMessage({ type: 'err', text: e?.message || 'Ro‘yxatni yuklab bo‘lmadi.' });
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => { load(); }, [load]);

  const list = tab === 'students' ? students : teachers;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => [
      p.first_name, p.last_name, p.fullName, p.username, p.login, p.student_code, p.class_name,
      (p.subjectNames || []).join(' '), (p.assignedClasses || []).join(' '),
    ].filter(Boolean).join(' ').toLowerCase().includes(q));
  }, [list, query]);

  const endpoint = (kind: 'student' | 'teacher', id: number) =>
    scope === 'teacher' ? `/api/teacher/manage/${kind}/${id}` : `/api/admin/manage/${kind}/${id}`;

  const runAction = async () => {
    if (!confirm) return;
    const { kind, person, action } = confirm;
    setBusyId(`${kind}-${person.id}`);
    setConfirm(null);
    setMessage(null);
    try {
      if (action === 'delete') {
        await apiRequest(endpoint(kind, person.id), { method: 'DELETE' });
        setMessage({ type: 'ok', text: 'Profil butunlay o‘chirildi.' });
      } else {
        await apiRequest(endpoint(kind, person.id), {
          method: 'PUT',
          body: JSON.stringify({ isActive: action === 'unblock' }),
        });
        setMessage({ type: 'ok', text: action === 'unblock' ? 'Blokdan chiqarildi.' : 'Profil bloklandi.' });
      }
      await load();
    } catch (e: any) {
      setMessage({ type: 'err', text: e?.message || 'Amal bajarilmadi.' });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const displayName = (p: Person) => p.fullName || `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.username || 'Nomsiz';
  const subInfo = (p: Person) => p.class_name
    ? `${p.class_name}${p.student_code ? ` · ${p.student_code}` : ''}${p.login ? ` · @${p.login}` : ''}`
    : `${(p.subjectNames || []).join(', ') || 'O‘qituvchi'}${p.username ? ` · @${p.username}` : ''}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Profillarni boshqarish</h1>
          <p className="text-sm text-slate-500 mt-0.5">O‘quvchi va ustozlarni bloklash, blokdan chiqarish yoki butunlay o‘chirish</p>
        </div>
        <button type="button" onClick={load} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Yangilash
        </button>
      </div>

      {message ? (
        <div className={`p-3.5 rounded-xl border text-sm flex items-center gap-2.5 ${message.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
          {message.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
          {([
            ['students', `O‘quvchilar (${students.length})`, Users],
            ['teachers', `Ustozlar (${teachers.length})`, UserCheck],
          ] as const).map(([k, label, Icon]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${tab === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ism, login, sinf bo‘yicha qidirish..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm outline-none focus:ring-4 focus:ring-sky-500/15" />
        </div>
      </div>

      <div className="glass-surface-strong rounded-[1.65rem] border border-white/90 overflow-hidden shadow-[0_22px_55px_-35px_rgba(25,45,100,.3)]">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Yuklanmoqda...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">Topilmadi</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 bg-white/60 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Profil</th>
                  <th className="py-3 px-3">Ma’lumot</th>
                  <th className="py-3 px-3">Holat</th>
                  <th className="py-3 px-4 text-right">Boshqarish</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const kind = tab === 'students' ? 'student' : 'teacher';
                  const rowKey = `${kind}-${p.id}`;
                  const isBusy = busyId === rowKey;
                  const blocked = !p.is_active;
                  return (
                    <motion.tr key={rowKey} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${blocked ? 'bg-slate-200 text-slate-500' : 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'}`}>
                            {displayName(p).slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">{displayName(p)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{subInfo(p)}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${blocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {blocked ? <><Ban className="w-3 h-3" /> Bloklangan</> : <><ShieldCheck className="w-3 h-3" /> Faol</>}
                        </span>
                        {p.is_approved === false ? <span className="ml-1.5 text-[10px] font-semibold text-amber-700">Tasdiqlanmagan</span> : null}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirm({ kind, person: p, action: blocked ? 'unblock' : 'block' })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 ${blocked ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'}`}
                          >
                            {blocked ? <><CheckCircle2 className="w-3.5 h-3.5" /> Blokdan chiqarish</> : <><Ban className="w-3.5 h-3.5" /> Bloklash</>}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirm({ kind, person: p, action: 'delete' })}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            aria-label="O‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!confirm}
        title={confirm?.action === 'delete' ? 'Profilni butunlay o‘chirish?' : confirm?.action === 'block' ? 'Profilni bloklash?' : 'Blokdan chiqarish?'}
        message={confirm?.action === 'delete'
          ? `"${confirm.person ? displayName(confirm.person) : ''}" profili va unga tegishli barcha ma’lumotlar (testlar, natijalar, xabarlar) butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.`
          : confirm?.action === 'block'
          ? `"${confirm.person ? displayName(confirm.person) : ''}" tizimga kira olmaydi va barcha so‘rovlari rad etiladi.`
          : `"${confirm.person ? displayName(confirm.person) : ''}" qaytadan tizimga kira olishi mumkin bo‘ladi.`}
        confirmLabel={confirm?.action === 'delete' ? 'Ha, o‘chirish' : confirm?.action === 'block' ? 'Ha, bloklash' : 'Ha, ochish'}
        cancelLabel="Bekor qilish"
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
