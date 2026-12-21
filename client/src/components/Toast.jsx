import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageSquare, Bell, Users, CheckCircle, Mail, Heart, AtSign, Code, UserPlus } from 'lucide-react';

const NOTIFICATION_ICONS = {
  connection_request: Users,
  connection_accepted: CheckCircle,
  new_message: Mail,
  follow: UserPlus,
  project_invitation: Code,
  project_join_request: UserPlus,
  project_acceptance: CheckCircle,
  comment: MessageSquare,
  like: Heart,
  mention: AtSign,
  system: Bell,
};

const NOTIFICATION_COLORS = {
  connection_request: { bg: 'bg-brand-light/10', text: 'text-brand', border: 'border-brand/20', iconBg: 'bg-brand-light', iconText: 'text-brand' },
  connection_accepted: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', iconBg: 'bg-emerald-100', iconText: 'text-emerald-600' },
  new_message: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', iconBg: 'bg-blue-100', iconText: 'text-blue-600' },
  follow: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', iconBg: 'bg-purple-100', iconText: 'text-purple-600' },
  project_invitation: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', iconBg: 'bg-indigo-100', iconText: 'text-indigo-600' },
  project_join_request: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', iconBg: 'bg-amber-100', iconText: 'text-amber-600' },
  project_acceptance: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', iconBg: 'bg-teal-100', iconText: 'text-teal-600' },
  comment: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', iconBg: 'bg-rose-100', iconText: 'text-rose-600' },
  like: { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200', iconBg: 'bg-pink-100', iconText: 'text-pink-600' },
  mention: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', iconBg: 'bg-orange-100', iconText: 'text-orange-600' },
  system: { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', iconBg: 'bg-slate-100', iconText: 'text-slate-600' },
};

// Simple toast store (in a real app, you might use a context or Redux)
let toastQueue = [];
let toastId = 0;
const subscribers = new Set();

const notifySubscribers = () => {
  subscribers.forEach(cb => cb([...toastQueue]));
};

export const addToast = (notification) => {
  const id = ++toastId;
  const toast = { id, ...notification, timestamp: Date.now() };
  toastQueue = [...toastQueue, toast];
  notifySubscribers();

  // Auto-dismiss after 3 seconds
  setTimeout(() => {
    removeToast(id);
  }, 3000);
};

export const removeToast = (id) => {
  toastQueue = toastQueue.filter(t => t.id !== id);
  notifySubscribers();
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const callback = (newToasts) => setToasts(newToasts);
    subscribers.add(callback);
    // Initial sync
    setToasts([...toastQueue]);
    return () => {
      subscribers.delete(callback);
    };
  }, []);

  return (
    <>
      {children}
      <AnimatePresence>
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </AnimatePresence>
    </>
  );
};

const Toast = ({ toast, onClose }) => {
  const Icon = NOTIFICATION_ICONS[toast.verb] || Bell;
  const colors = NOTIFICATION_COLORS[toast.verb] || NOTIFICATION_COLORS.system;

  // Format time
  const timeAgo = new Date(toast.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <motion.div
      initial={{ opacity: 0, x: 300, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 300, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      className={`fixed bottom-5 right-5 z-50 w-full max-w-sm ${colors.bg} ${colors.border} border rounded-xl shadow-lg2 overflow-hidden`}
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-start gap-3 p-4">
        <div className={`flex shrink-0 h-10 w-10 items-center justify-center rounded-lg ${colors.iconBg} ${colors.iconText}`}>
          <Icon size={20} />
        </div>

        <div className="flex-1 min-w-0">
          <p className={`font-medium ${colors.text}`}>
            {toast.description || 'You have a new notification'}
          </p>
          <p className={`text-sm mt-1 ${colors.text}/70`}>{timeAgo}</p>
        </div>

        <button
          onClick={onClose}
          className="flex shrink-0 items-center justify-center h-8 w-8 rounded-lg hover:bg-black/5 transition-colors"
          aria-label="Dismiss notification"
        >
          <X size={16} className="text-slate-400 hover:text-slate-600" />
        </button>
      </div>

      {/* Progress bar for auto-dismiss */}
      <motion.div
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: 3, ease: 'linear' }}
        className="absolute bottom-0 left-0 h-1 bg-brand/30 origin-left"
      />
    </motion.div>
  );
};

export default Toast;