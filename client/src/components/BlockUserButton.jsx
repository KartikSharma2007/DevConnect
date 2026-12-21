import { useEffect, useState } from 'react';
import { Ban, Loader2, ShieldCheck } from 'lucide-react';
import axiosInstance from '../utils/axios';
import { addToast } from './Toast';
import BlockConfirmationModal from './BlockConfirmationModal';

const BlockUserButton = ({ userId, userName, className = '' }) => {
  const [blocked, setBlocked] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    axiosInstance.get(`/blocks/check/${userId}/`)
      .then((res) => !cancelled && setBlocked(Boolean(res.data.i_blocked_them)))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  const confirm = async (reason) => {
    if (busy) return;
    setBusy(true);
    try {
      if (blocked) {
        await axiosInstance.delete(`/blocks/${userId}/`);
        setBlocked(false);
        addToast({ verb: 'system', description: `${userName || 'User'} unblocked successfully.` });
      } else {
        await axiosInstance.post(`/blocks/${userId}/`, { reason: reason || '' });
        setBlocked(true);
        addToast({ verb: 'system', description: `${userName || 'User'} blocked successfully.` });
        window.dispatchEvent(new CustomEvent('block-state-changed', { detail: { userId, blocked: true } }));
      }
      setOpen(false);
    } catch (error) {
      addToast({ verb: 'system', description: error.response?.data?.error || 'Could not update block status.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={busy}
        className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${blocked ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'border-red-200 bg-white text-red-600 hover:bg-red-50'} ${className}`}
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : blocked ? <ShieldCheck size={16} /> : <Ban size={16} />}
        {blocked ? 'Unblock' : 'Block user'}
      </button>
      <BlockConfirmationModal open={open} mode={blocked ? 'unblock' : 'block'} userName={userName} busy={busy} onConfirm={confirm} onClose={() => !busy && setOpen(false)} />
    </>
  );
};

export default BlockUserButton;
