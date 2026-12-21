import { useEffect, useRef, useState } from 'react';
import { Ban, Loader2, MoreHorizontal, Share2, UserMinus } from 'lucide-react';
import axiosInstance from '../utils/axios';
import { addToast } from './Toast';
import BlockConfirmationModal from './BlockConfirmationModal';

const ProfileActionMenu = ({
  userId,
  userName,
  profileUrl,
  isConnected = false,
  onRemoved,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    axiosInstance.get(`/blocks/check/${userId}/`)
      .then((res) => !cancelled && setBlocked(Boolean(res.data.i_blocked_them)))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (!open) return;
    const closeMenu = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, [open]);

  const removeConnection = async () => {
    if (!isConnected || busy) return;
    setBusy(true);
    try {
      const response = await axiosInstance.get('/connections/');
      const items = response.data?.results || (Array.isArray(response.data) ? response.data : []);
      const relation = items.find((item) =>
        ['connected', 'accepted'].includes(item.status) &&
        (item.sender?.id === userId || item.receiver?.id === userId)
      );
      if (relation) {
        await axiosInstance.delete(`/connections/${relation.id}/delete/`);
        onRemoved?.(userId);
        window.dispatchEvent(new CustomEvent('connection-state-changed'));
        addToast({ verb: 'system', description: 'Connection removed.' });
      }
    } catch (error) {
      addToast({ verb: 'system', description: error.response?.data?.error || 'Could not remove connection.' });
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  const shareProfile = async () => {
    const url = profileUrl || window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${userName || 'DevConnect'} profile`, url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        addToast({ verb: 'system', description: 'Profile link copied.' });
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        addToast({ verb: 'system', description: 'Profile link copied.' });
      }
    } catch {
      // Native share can be cancelled by the user.
    } finally {
      setOpen(false);
    }
  };

  const confirmBlock = async (reason) => {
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
        window.dispatchEvent(new CustomEvent('block-state-changed', { detail: { userId, blocked: true } }));
        addToast({ verb: 'system', description: `${userName || 'User'} blocked successfully.` });
      }
      setBlockModalOpen(false);
    } catch (error) {
      addToast({ verb: 'system', description: error.response?.data?.error || 'Could not update block status.' });
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <div ref={menuRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Profile actions"
        aria-expanded={open}
        disabled={busy}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-brand/40 hover:bg-brand-light hover:text-brand-dark disabled:opacity-60"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <MoreHorizontal size={19} />}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl">
          {isConnected && (
            <button type="button" onClick={removeConnection} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50">
              <UserMinus size={16} /> Remove connection
            </button>
          )}
          <button type="button" onClick={shareProfile} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Share2 size={16} /> Share profile
          </button>
          <button type="button" onClick={() => { setOpen(false); setBlockModalOpen(true); }} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold hover:bg-red-50 ${blocked ? 'text-emerald-700' : 'text-red-600'}`}>
            <Ban size={16} /> {blocked ? 'Unblock user' : 'Block user'}
          </button>
        </div>
      )}
      <BlockConfirmationModal
        open={blockModalOpen}
        mode={blocked ? 'unblock' : 'block'}
        userName={userName}
        busy={busy}
        onConfirm={confirmBlock}
        onClose={() => !busy && setBlockModalOpen(false)}
      />
    </div>
  );
};

export default ProfileActionMenu;
