import { useEffect, useState } from 'react';
import { Loader2, UserCheck, UserX } from 'lucide-react';
import axiosInstance from '../utils/axios';
import { addToast } from './Toast';
import BlockConfirmationModal from './BlockConfirmationModal';

const BlockedUsers = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/blocks/');
      setItems(Array.isArray(res.data) ? res.data : res.data.results || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const confirmUnblock = async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      await axiosInstance.delete(`/blocks/${selected.blocked_user.id}/`);
      setItems((current) => current.filter((item) => item.id !== selected.id));
      setSelected(null);
      addToast({ verb: 'system', description: 'User unblocked successfully.' });
    } catch (error) {
      addToast({ verb: 'system', description: error.response?.data?.error || 'Could not unblock user.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 p-10 text-slate-400"><Loader2 className="animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <UserX size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 font-semibold text-slate-700">You haven't blocked anyone yet.</p>
          <p className="mt-1 text-sm text-slate-400">Blocked users will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex min-w-0 items-center gap-3">
                {item.blocked_user?.avatar ? (
                  <img src={item.blocked_user.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-light font-bold text-brand-dark">
                    {(item.blocked_user?.full_name || item.blocked_user?.username || '?').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{item.blocked_user?.full_name || item.blocked_user?.username}</p>
                  <p className="truncate text-sm text-slate-500">@{item.blocked_user?.username}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelected(item)} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
                <UserCheck size={15} /> Unblock
              </button>
            </div>
          ))}
        </div>
      )}
      <BlockConfirmationModal open={Boolean(selected)} mode="unblock" userName={selected?.blocked_user?.full_name || selected?.blocked_user?.username} busy={busy} onConfirm={confirmUnblock} onClose={() => setSelected(null)} />
    </div>
  );
};

export default BlockedUsers;
