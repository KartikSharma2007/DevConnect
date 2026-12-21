import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X, Plus, Pencil } from 'lucide-react';

export const inputClasses =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light disabled:bg-slate-50 disabled:text-slate-400';

// Turn an API error object into readable text
export const formatError = (error) => {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error.detail) return error.detail;
  if (error.message) return error.message;
  if (error.error) return error.error;
  return Object.entries(error)
    .map(([field, msgs]) => {
      const text = Array.isArray(msgs) ? msgs.join(' ') : String(msgs);
      return field === 'non_field_errors' ? text : `${field.replace(/_/g, ' ')}: ${text}`;
    })
    .join('\n');
};

export const Field = ({ label, required, hint, htmlFor, children, className = '' }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label htmlFor={htmlFor} className="text-sm font-semibold text-slate-900">
      {label}
      {required && <span className="text-red-500"> *</span>}
    </label>
    {children}
    {hint && <p className="text-xs text-slate-400">{hint}</p>}
  </div>
);

/* Centered modal rendered in <body> so it is never clipped by page transforms */
export const Modal = ({ title, onClose, children, wide = false }) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-lg2 sm:rounded-3xl ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-xl'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </motion.div>
    </div>,
    document.body
  );
};

/* Section heading: icon badge + serif title + gold hairline + add / edit buttons */
export const SectionHeader = ({ title, icon: Icon, onAdd, onEdit, addLabel = 'Add' }) => (
  <div className="mb-6">
    <div className="flex items-center gap-3">
      {Icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
          <Icon size={18} />
        </span>
      )}
      <h2 className="font-display flex-1 text-xl font-bold text-slate-900">{title}</h2>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`${addLabel} ${title}`}
          title={addLabel}
          className="flex h-8 items-center gap-1 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark"
        >
          <Plus size={14} /> {addLabel}
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title}`}
          title="Edit"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark"
        >
          <Pencil size={14} />
        </button>
      )}
    </div>
    <div className="pf-rule mt-4" />
  </div>
);

export const EmptyHint = ({ text, actionLabel, onAction }) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-7 text-center">
    <p className="mx-auto max-w-sm text-sm leading-relaxed text-slate-500">{text}</p>
    {onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-3.5 inline-flex items-center gap-1 rounded-full border border-brand/40 px-4 py-1.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-light"
      >
        <Plus size={14} /> {actionLabel}
      </button>
    )}
  </div>
);