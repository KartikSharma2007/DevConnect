import { AlertTriangle, Loader2, X } from 'lucide-react';

const BlockConfirmationModal = ({
  open,
  mode = 'block',
  userName,
  busy = false,
  onConfirm,
  onClose,
}) => {
  if (!open) return null;
  const blocking = mode === 'block';
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="block-dialog-title" className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${blocking ? 'bg-red-50 text-red-600' : 'bg-brand-light text-brand-dark'}`}>
            {blocking ? <AlertTriangle size={22} /> : <X size={22} />}
          </span>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <h2 id="block-dialog-title" className="mt-5 text-xl font-extrabold text-slate-900">
          {blocking ? 'Block this user?' : 'Unblock this user?'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {blocking
            ? `${userName || 'This user'} won't be able to message you or send connection requests. Existing connections and conversations will be restricted.`
            : `${userName || 'This user'} will be able to interact with you again according to your privacy settings.`}
        </p>
        {blocking && (
          <label className="mt-5 block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">Reason (optional)</span>
            <textarea id="block-reason" rows={3} placeholder="Why are you blocking this user?" className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand-light" />
          </label>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={(event) => {
              const reason = blocking ? document.getElementById('block-reason')?.value?.trim() : '';
              onConfirm(reason);
            }}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white ${blocking ? 'bg-red-600 hover:bg-red-700' : 'bg-brand hover:bg-brand-dark'}`}
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {blocking ? 'Block user' : 'Unblock user'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BlockConfirmationModal;
