import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  UserPlus,
  CheckCircle,
  CheckCheck,
  Mail,
  Code,
  MessageCircle,
  Heart,
  AtSign,
  Bell,
  BellOff,
  Loader2,
  AlertCircle,
  X,
  ArrowUpRight,
  Sparkles,
  Inbox,
} from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  deleteNotification,
  clearSuccess,
  clearError,
} from '../../store/slices/notificationSlice';
import { acceptConnectionRequest, rejectConnectionRequest, fetchPendingRequests } from '../../store/slices/connectionSlice';
import { addToast } from '../../components/Toast';
import notificationsHero from '../../assets/notifications-hero.webp';
import useIsMobile from '../../hooks/useIsMobile';

/* ------------------------------------------------------------------ */
/* Notification metadata                                               */
/* ------------------------------------------------------------------ */

// Full class names are written out so Tailwind can see them
const TONES = {
  brand: { chip: 'bg-brand-light text-brand-dark', badge: 'bg-brand text-white' },
  emerald: { chip: 'bg-emerald-50 text-emerald-700', badge: 'bg-emerald-500 text-white' },
  blue: { chip: 'bg-blue-50 text-blue-700', badge: 'bg-blue-500 text-white' },
  violet: { chip: 'bg-violet-50 text-violet-700', badge: 'bg-violet-500 text-white' },
  indigo: { chip: 'bg-indigo-50 text-indigo-700', badge: 'bg-indigo-500 text-white' },
  amber: { chip: 'bg-amber-50 text-amber-700', badge: 'bg-amber-500 text-white' },
  teal: { chip: 'bg-teal-50 text-teal-700', badge: 'bg-teal-500 text-white' },
  rose: { chip: 'bg-rose-50 text-rose-700', badge: 'bg-rose-500 text-white' },
  pink: { chip: 'bg-pink-50 text-pink-700', badge: 'bg-pink-500 text-white' },
  orange: { chip: 'bg-orange-50 text-orange-700', badge: 'bg-orange-500 text-white' },
  slate: { chip: 'bg-slate-100 text-slate-600', badge: 'bg-slate-500 text-white' },
};

const VERBS = {
  connection_request: { label: 'Connection request', icon: Users, tone: 'brand', action: 'sent you a connection request' },
  connection_accepted: { label: 'Connected', icon: CheckCircle, tone: 'emerald', action: 'accepted your connection request' },
  new_message: { label: 'Message', icon: Mail, tone: 'blue', action: 'sent you a message' },
  follow: { label: 'New follower', icon: UserPlus, tone: 'violet', action: 'started following you' },
  project_invitation: { label: 'Project invite', icon: Code, tone: 'indigo', action: 'invited you to a project' },
  project_join_request: { label: 'Join request', icon: UserPlus, tone: 'amber', action: 'asked to join your project' },
  project_acceptance: { label: 'Request accepted', icon: CheckCircle, tone: 'teal', action: 'accepted your request to join a project' },
  comment: { label: 'Comment', icon: MessageCircle, tone: 'rose', action: 'commented on your post' },
  like: { label: 'Like', icon: Heart, tone: 'pink', action: 'liked your post' },
  mention: { label: 'Mention', icon: AtSign, tone: 'orange', action: 'mentioned you' },
  system: { label: 'Welcome', icon: Sparkles, tone: 'brand', action: '' },
};

const metaFor = (verb) => VERBS[verb] || VERBS.system;

const FILTERS = [
  { key: 'all', label: 'All', verbs: null },
  { key: 'new', label: 'New', verbs: null },
  { key: 'connections', label: 'Connections', verbs: ['connection_request', 'connection_accepted', 'follow'] },
  { key: 'projects', label: 'Projects', verbs: ['project_invitation', 'project_join_request', 'project_acceptance'] },
  { key: 'messages', label: 'Messages', verbs: ['new_message'] },
  { key: 'social', label: 'Social', verbs: ['comment', 'like', 'mention'] },
];

// Where clicking a notification should take you
const routeFor = (n) => {
  const username = n.actor?.username;
  switch (n.verb) {
    case 'connection_request':
    case 'connection_accepted':
    case 'follow':
    case 'comment':
    case 'like':
    case 'mention':
      return username ? `/developers/${username}` : null;
    case 'project_invitation':
    case 'project_join_request':
    case 'project_acceptance':
      return n.target_object_id ? `/projects/${n.target_object_id}` : '/projects';
    case 'new_message':
      return '/messages';
    default:
      return null;
  }
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const getTimeAgo = (timestamp) => {
  const diff = Date.now() - new Date(timestamp).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 2592000000) return `${Math.floor(diff / 86400000)}d ago`;
  return new Date(timestamp).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const groupLabel = (timestamp) => {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(timestamp))) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  return 'Earlier';
};

const GROUP_ORDER = ['Today', 'Yesterday', 'This week', 'Earlier'];

const nameOf = (actor) =>
  actor ? [actor.first_name, actor.last_name].filter(Boolean).join(' ') || actor.username : 'DevConnect';

const initialsOf = (actor) => {
  const parts = nameOf(actor).trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || 'D';
};

const AVATAR_GRADIENTS = [
  'from-brand to-brand-dark',
  'from-indigo-500 to-violet-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-sky-400 to-blue-600',
];

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

const Avatar = ({ actor, meta }) => {
  const Icon = meta.icon;
  const tone = TONES[meta.tone];
  const avatar = actor?.profile?.avatar;
  const gradient = AVATAR_GRADIENTS[(actor?.id || 0) % AVATAR_GRADIENTS.length];

  return (
    <div className="alerts-avatar relative shrink-0">
      {avatar ? (
        <img src={avatar} alt="" className="h-12 w-12 rounded-full object-cover ring-2 ring-white" />
      ) : (
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${gradient} text-sm font-bold text-white ring-2 ring-white`}
        >
          {actor ? initialsOf(actor) : <Sparkles size={18} />}
        </div>
      )}
      <span
        className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white ${tone.badge}`}
      >
        <Icon size={12} strokeWidth={2.6} />
      </span>
    </div>
  );
};

const NotificationRow = ({ notification, index, isNew, onOpen, onDismiss, onConnectionAction }) => {
  const { actor, verb, description, timestamp } = notification;
  const meta = metaFor(verb);
  const tone = TONES[meta.tone];
  const route = routeFor(notification);
  const sentence = description || `${nameOf(actor)} ${meta.action}`.trim();

  const open = () => route && onOpen(notification, route);
  const isWelcome = verb === 'system';

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
      transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.035 }}
      className="relative"
    >
      <div
        role={route ? 'link' : undefined}
        tabIndex={route ? 0 : undefined}
        onClick={open}
        onKeyDown={(e) => {
          if (route && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            open();
          }
        }}
        className={`alerts-row group relative flex items-start gap-4 px-4 py-5 transition-colors sm:px-6 ${
          route ? 'cursor-pointer hover:bg-slate-50' : ''
        } ${isWelcome ? 'bg-gradient-to-r from-brand-light/70 via-white to-indigo-50/60' : isNew ? 'bg-gradient-to-r from-brand-light/70 via-brand-light/25 to-white' : 'bg-white'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40`}
      >
        {isNew && (
          <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-brand to-sky-400" aria-hidden />
        )}

        {isWelcome ? (
          <div className="alerts-welcome-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-indigo-500 text-white shadow-md">
            <Sparkles size={22} />
          </div>
        ) : (
          <Avatar actor={actor} meta={meta} />
        )}

        <div className="alerts-row-content min-w-0 flex-1">
          {isWelcome && <p className="alerts-welcome-label mb-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-dark">Welcome to DevConnect</p>}
          <p className={`alerts-copy text-[0.94rem] leading-snug ${isNew ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
            {sentence}
          </p>

          <div className="alerts-meta mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${tone.chip}`}>
              {meta.label}
            </span>
            <time className="text-xs text-slate-400" dateTime={timestamp}>
              {getTimeAgo(timestamp)}
            </time>
            {isNew && (
              <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-brand">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" /> New
              </span>
            )}
          </div>
          {verb === 'connection_request' && notification.target_object_id && (
            <div className="alerts-connection-actions mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onConnectionAction(notification.target_object_id, 'accept');
                }}
                className="alerts-accept rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-dark"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onConnectionAction(notification.target_object_id, 'reject');
                }}
                className="alerts-decline rounded-full border border-slate-200 px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Decline
              </button>
            </div>
          )}
        </div>

        <div className="alerts-row-actions flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          {route && (
            <span
              className="alerts-open flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors group-hover:bg-brand group-hover:text-white"
              aria-hidden
            >
              <ArrowUpRight size={15} />
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(notification.id);
            }}
            aria-label="Dismiss notification"
            title="Dismiss"
            className="alerts-dismiss flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </motion.li>
  );
};

const SkeletonList = () => (
  <div className="alerts-skeleton overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
    {[0, 1, 2, 3, 4].map((i) => (
      <div key={i} className="alerts-skeleton-row flex animate-pulse items-start gap-4 border-b border-slate-100 px-5 py-4 last:border-0">
        <div className="h-12 w-12 shrink-0 rounded-full bg-slate-200" />
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="h-3.5 w-3/4 rounded bg-slate-200" />
          <div className="h-3 w-1/3 rounded bg-slate-100" />
        </div>
      </div>
    ))}
  </div>
);

const EMPTY_COPY = {
  all: ['No alerts yet', 'Connection requests, messages, project invites and other updates will show up here.'],
  new: ["You're all caught up", 'Nothing new since you last checked. Nice work.'],
  connections: ['No connection alerts', 'Requests, accepted connections and new followers will appear here.'],
  projects: ['No project alerts', 'Invites and join requests for your projects will appear here.'],
  messages: ['No message alerts', 'New message notifications will appear here.'],
  social: ['No social alerts', 'Likes, comments and mentions will appear here.'],
};

const EmptyState = ({ filter }) => {
  const copy = EMPTY_COPY[filter] || ['Nothing here', ''];
  const Icon = filter === 'new' ? CheckCheck : filter === 'all' ? BellOff : Inbox;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="alerts-empty flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-indigo-50 text-brand">
        <Icon size={28} />
      </div>
      <h3 className="text-lg font-bold text-slate-800">{copy[0]}</h3>
      <p className="max-w-sm text-sm text-slate-500">{copy[1]}</p>
    </motion.div>
  );
};

const Stat = ({ label, value }) => (
  <div className="alerts-stat rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur-sm">
    <p className="alerts-stat-value text-2xl font-extrabold leading-none tracking-tight">{value}</p>
    <p className="alerts-stat-label mt-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-slate-300">{label}</p>
  </div>
);

/* ------------------------------------------------------------------ */
/* Mobile layout (phones only, < 768px)                                */
/* ------------------------------------------------------------------ */

const MobileAvatar = ({ actor, meta }) => {
  const Icon = meta.icon;
  const tone = TONES[meta.tone];
  const avatar = actor?.profile?.avatar;
  const gradient = AVATAR_GRADIENTS[(actor?.id || 0) % AVATAR_GRADIENTS.length];
  return (
    <div className="relative shrink-0">
      {avatar ? (
        <img src={avatar} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-white" />
      ) : (
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${gradient} text-[0.8rem] font-bold text-white ring-2 ring-white`}
        >
          {actor ? initialsOf(actor) : <Sparkles size={17} />}
        </div>
      )}
      <span
        className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white ${tone.badge}`}
      >
        <Icon size={10} strokeWidth={2.8} />
      </span>
    </div>
  );
};

/* One alert as a card. Swipe left to dismiss; tap to open. */
const MobileAlertCard = ({ notification, isNew, onOpen, onDismiss, onConnectionAction }) => {
  const { actor, verb, description, timestamp } = notification;
  const meta = metaFor(verb);
  const tone = TONES[meta.tone];
  const route = routeFor(notification);
  const sentence = description || `${nameOf(actor)} ${meta.action}`.trim();
  const isWelcome = verb === 'system';
  const dragged = useRef(false);

  const open = () => route && onOpen(notification, route);

  const surface = isWelcome
    ? 'border-brand/20 bg-gradient-to-br from-cyan-50 to-indigo-50'
    : isNew
      ? 'border-brand/25 bg-cyan-50'
      : 'border-slate-200 bg-white';

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{ duration: 0.25 }}
      className="relative overflow-hidden rounded-2xl shadow-card"
    >
      <div aria-hidden className="absolute inset-0 flex items-center justify-end rounded-2xl bg-rose-500 pr-5 text-white">
        <span className="flex items-center gap-1.5 text-xs font-bold">
          <X size={16} /> Dismiss
        </span>
      </div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.55, right: 0 }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -96 || info.velocity.x < -650) onDismiss(notification.id);
          setTimeout(() => {
            dragged.current = false;
          }, 60);
        }}
        onClick={() => {
          if (!dragged.current) open();
        }}
        role={route ? 'link' : undefined}
        tabIndex={route ? 0 : undefined}
        onKeyDown={(e) => {
          if (route && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            open();
          }
        }}
        className={`relative flex items-start gap-3 rounded-2xl border p-3.5 ${surface} ${
          route ? 'cursor-pointer active:brightness-[0.98]' : ''
        } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40`}
      >
        {isNew && <span aria-hidden className="absolute left-0 top-4 h-8 w-1 rounded-r-full bg-brand" />}

        {isWelcome ? (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-indigo-500 text-white shadow-md">
            <Sparkles size={20} />
          </div>
        ) : (
          <MobileAvatar actor={actor} meta={meta} />
        )}

        <div className="min-w-0 flex-1">
          {isWelcome && (
            <p className="mb-0.5 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-brand-dark">
              Welcome to DevConnect
            </p>
          )}
          <p className={`line-clamp-3 text-[0.88rem] leading-snug ${isNew ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
            {sentence}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[0.66rem] font-semibold ${tone.chip}`}>
              {meta.label}
            </span>
            <time className="text-[0.72rem] text-slate-400" dateTime={timestamp}>
              {getTimeAgo(timestamp)}
            </time>
            {isNew && (
              <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-wide text-brand">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" /> New
              </span>
            )}
          </div>

          {verb === 'connection_request' && notification.target_object_id && (
            <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onConnectionAction(notification.target_object_id, 'accept');
                }}
                className="min-h-[40px] rounded-xl bg-brand text-[0.8rem] font-bold text-white active:bg-brand-dark"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onConnectionAction(notification.target_object_id, 'reject');
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white text-[0.8rem] font-bold text-slate-600 active:bg-slate-50"
              >
                Decline
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss(notification.id);
          }}
          aria-label="Dismiss notification"
          className="-mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 active:bg-rose-50 active:text-rose-500"
        >
          <X size={16} />
        </button>
      </motion.div>
    </motion.li>
  );
};

const MobileStat = ({ label, value, highlight }) => (
  <div className="min-w-0 rounded-xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10">
    <p className={`text-xl font-extrabold leading-none tracking-tight ${highlight ? 'text-cyan-200' : 'text-white'}`}>{value}</p>
    <p className="mt-1 truncate text-xs font-medium text-slate-300">{label}</p>
  </div>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const Notifications = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { notifications, loading, unreadCount, error, success } = useSelector((state) => state.notification);

  const [filter, setFilter] = useState('all');
  const [markAllLoading, setMarkAllLoading] = useState(false);
  const [manualMark, setManualMark] = useState(false);
  // Ids that were unread when they arrived, so they stay highlighted while you read them
  const [freshIds, setFreshIds] = useState(() => new Set());

  // Load, then keep fresh
  useEffect(() => {
    dispatch(fetchNotifications());
    const t = setInterval(() => dispatch(fetchNotifications()), 30000);
    return () => clearInterval(t);
  }, [dispatch]);

  // Remember which notifications are new BEFORE they get auto-marked as read
  useEffect(() => {
    if (!notifications?.length) return;
    const unread = notifications.filter((n) => !n.is_read && !freshIds.has(n.id));
    if (unread.length) {
      setFreshIds((prev) => new Set([...prev, ...unread.map((n) => n.id)]));
    }
  }, [notifications, freshIds]);

  // Opening the page counts as seeing them (keeps the sidebar badge honest)
  useEffect(() => {
    if (!(unreadCount > 0)) return undefined;
    const t = setTimeout(() => dispatch(markAllNotificationsAsRead()), 1500);
    return () => clearTimeout(t);
  }, [unreadCount, dispatch]);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => {
      dispatch(clearSuccess());
      setManualMark(false);
    }, 3000);
    return () => clearTimeout(t);
  }, [success, dispatch]);

  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  const list = useMemo(() => (Array.isArray(notifications) ? notifications : []), [notifications]);

  const counts = useMemo(() => {
    const c = { all: list.length, new: list.filter((n) => freshIds.has(n.id)).length };
    FILTERS.forEach((f) => {
      if (f.verbs) c[f.key] = list.filter((n) => f.verbs.includes(n.verb)).length;
    });
    return c;
  }, [list, freshIds]);

  const todayCount = useMemo(() => list.filter((n) => groupLabel(n.timestamp) === 'Today').length, [list]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter);
    if (filter === 'new') return list.filter((n) => freshIds.has(n.id));
    if (f?.verbs) return list.filter((n) => f.verbs.includes(n.verb));
    return list;
  }, [list, filter, freshIds]);

  const groups = useMemo(() => {
    const map = new Map();
    visible.forEach((n) => {
      const g = groupLabel(n.timestamp);
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(n);
    });
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ label: g, items: map.get(g) }));
  }, [visible]);

  const handleMarkAll = async () => {
    setManualMark(true);
    setMarkAllLoading(true);
    try {
      await dispatch(markAllNotificationsAsRead()).unwrap();
    } catch {
      /* the error toast comes from the slice */
    } finally {
      setMarkAllLoading(false);
    }
  };

  const handleOpen = (_n, route) => navigate(route);
  const handleDismiss = (id) => dispatch(deleteNotification(id));
  const handleConnectionAction = async (connectionId, action) => {
    const request = action === 'accept'
      ? acceptConnectionRequest(connectionId)
      : rejectConnectionRequest(connectionId);
    const result = await dispatch(request);
    if (request.fulfilled.match(result)) {
      const requestNotification = notifications.find((notification) =>
          notification.verb === 'connection_request' &&
          notification.target_object_id === connectionId
        );
      if (requestNotification?.id) {
        dispatch(deleteNotification(requestNotification.id));
      }
      dispatch({
        type: 'notification/upsertLocalNotification',
        payload: {
          id: `connection-action-${connectionId}-${action}`,
          verb: action === 'accept' ? 'connection_accepted' : 'system',
          description: action === 'accept'
            ? `You accepted ${requestNotification?.actor?.username || 'this user'}'s connection request.`
            : `You declined ${requestNotification?.actor?.username || 'this user'}'s connection request.`,
          timestamp: new Date().toISOString(),
          is_read: false,
          actor: requestNotification?.actor || null,
          target_object_id: connectionId,
        },
      });
      addToast({
        verb: action === 'accept' ? 'connection_accepted' : 'system',
        description: action === 'accept' ? 'Connection request accepted.' : 'Connection request declined.',
      });
    } else {
      addToast({ verb: 'system', description: result.payload?.error || result.payload?.detail || 'Could not update the connection request.' });
    }
    dispatch(fetchPendingRequests());
    dispatch(fetchNotifications());
  };

  const firstLoad = loading && !list.length;
  const newCount = counts.new;

  const toastsNode = (
      <AnimatePresence>
        {success && manualMark && (
          <motion.div
            key="ok"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="alerts-toast fixed bottom-24 right-5 z-50 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-emerald-700 shadow-lg2 md:bottom-6"
            role="status"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle size={16} />
            </span>
            All alerts marked as read
            <button
              type="button"
              onClick={() => dispatch(clearSuccess())}
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
        {error && (
          <motion.div
            key="err"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="alerts-toast fixed bottom-24 right-5 z-50 flex items-center gap-3 rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-semibold text-rose-700 shadow-lg2 md:bottom-6"
            role="alert"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100">
              <AlertCircle size={16} />
            </span>
            {error.message || error.detail || 'Something went wrong'}
            <button
              type="button"
              onClick={() => dispatch(clearError())}
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
  );

  if (isMobile) {
    return (
      <div className="alerts-page mx-auto w-full space-y-4 pb-6">
        <motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl bg-[#071a26] text-white shadow-lg2"
        >
          {/* Drawn with CSS, not the banner photo: the photo has "DEVCONNECT" written on it,
              which collided with the page title on a narrow screen. */}
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(340px 170px at 0% -15%, rgba(34,211,238,0.32), transparent 65%), radial-gradient(300px 190px at 105% 115%, rgba(99,102,241,0.38), transparent 65%), linear-gradient(120deg, #06121d 0%, #0b2a3a 55%, #0a4a58 100%)',
              }}
            />
            <div
              className="absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_85%_0%,black_10%,transparent_70%)]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand via-indigo-400 to-brand opacity-90" />
          </div>

          <div className="relative z-10 p-4">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                <Bell size={22} className="text-cyan-200" />
                {newCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-500 px-1 text-[0.65rem] font-bold ring-2 ring-[#071a26]">
                    {newCount > 99 ? '99+' : newCount}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[1.45rem] font-extrabold leading-tight tracking-tight">Alerts</h1>
                <p className="text-[0.85rem] leading-snug text-slate-300">
                  {newCount > 0
                    ? `${newCount} new update${newCount === 1 ? '' : 's'} for you`
                    : "You're all caught up"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={markAllLoading || unreadCount === 0}
                aria-label="Mark all as read"
                title="Mark all as read"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 transition active:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {markAllLoading ? <Loader2 size={18} className="animate-spin" /> : <CheckCheck size={18} />}
              </button>
            </div>

            {/* inline style on purpose: index.css forces any grid-cols-* class to 1-2 columns on phones */}
            <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <MobileStat label="New" value={newCount} highlight={newCount > 0} />
              <MobileStat label="Today" value={todayCount} />
              <MobileStat label="Total" value={list.length} />
            </div>
          </div>
        </motion.header>

        <div
          role="tablist"
          aria-label="Filter alerts"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            const count = counts[f.key] ?? 0;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.key)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[0.8rem] font-semibold transition active:scale-[0.97] ${
                  active
                    ? 'border-transparent bg-gradient-to-r from-brand to-brand-dark text-white shadow-[0_8px_18px_-8px_rgba(8,166,184,.8)]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {f.label}
                <span
                  className={`min-w-[1.2rem] rounded-full px-1.5 py-0.5 text-center text-[0.66rem] font-bold leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {firstLoad ? (
          <SkeletonList />
        ) : visible.length === 0 ? (
          <EmptyState filter={filter} />
        ) : (
          <div className="space-y-5">
            <p className="px-1 text-[0.72rem] text-slate-400">Swipe an alert left to dismiss it.</p>
            {groups.map((group) => (
              <section key={group.label} aria-label={group.label}>
                <h2 className="mb-2 flex items-center justify-between px-1 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                  {group.label}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.65rem] font-bold tracking-normal text-slate-500">
                    {group.items.length}
                  </span>
                </h2>
                <ul className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {group.items.map((n) => (
                      <MobileAlertCard
                        key={n.id}
                        notification={n}
                        isNew={freshIds.has(n.id)}
                        onOpen={handleOpen}
                        onDismiss={handleDismiss}
                        onConnectionAction={handleConnectionAction}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </div>
        )}

        {toastsNode}
      </div>
    );
  }

  return (
    <div className="alerts-page mx-auto w-full max-w-6xl space-y-6">
      {/* ----------------------------- Hero ----------------------------- */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="alerts-hero relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-900 to-[#06424b] px-6 py-7 text-white shadow-lg2 sm:px-8"
      >
        {/* Background banner image + dark fade so the title and actions stay readable */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <img
            src={notificationsHero}
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06202b]/95 via-[#0a2c3a]/70 to-[#0a2c3a]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#041a22]/50 via-transparent to-transparent" />
        </div>

        <div className="alerts-hero-content relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="alerts-heading-group flex items-center gap-4">
            <div className="alerts-hero-icon relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
              <Bell size={26} className="text-cyan-200" />
              {newCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-500 px-1.5 text-[0.7rem] font-bold ring-2 ring-slate-900">
                  {newCount > 99 ? '99+' : newCount}
                </span>
              )}
            </div>
            <div>
              <h1 className="alerts-title text-2xl font-extrabold tracking-tight sm:text-3xl">Alerts</h1>
              <p className="alerts-subtitle mt-0.5 text-sm text-slate-300">
                {newCount > 0
                  ? `${newCount} new update${newCount === 1 ? '' : 's'} waiting for you`
                  : "You're all caught up"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleMarkAll}
            disabled={markAllLoading || unreadCount === 0}
            className="alerts-mark-all inline-flex items-center justify-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-400/30 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
          >
            {markAllLoading ? <Loader2 size={16} className="animate-spin" /> : <CheckCheck size={16} />}
            {markAllLoading ? 'Marking…' : 'Mark all as read'}
          </button>
        </div>

        <div className="alerts-stats relative z-10 mt-6 grid grid-cols-3 gap-3">
          <Stat label="New" value={newCount} />
          <Stat label="Today" value={todayCount} />
          <Stat label="Total" value={list.length} />
        </div>
      </motion.header>

      {/* ---------------------------- Filters --------------------------- */}
      <div
        role="tablist"
        aria-label="Filter alerts"
        className="alerts-filters -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const count = counts[f.key] ?? 0;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.key)}
              className={`alerts-filter inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 ${
                active
                  ? 'border-transparent bg-gradient-to-r from-brand to-brand-dark text-white shadow-[0_8px_20px_-8px_rgba(8,166,184,.8)]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-brand/40 hover:text-brand'
              }`}
            >
              {f.label}
              <span
                className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[0.68rem] font-bold leading-none ${
                  active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ------------------------------ List ---------------------------- */}
      {firstLoad ? (
        <SkeletonList />
      ) : visible.length === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.label} aria-label={group.label} className="alerts-group">
              <h2 className="alerts-group-heading mb-2.5 flex items-center gap-3 px-1 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-slate-400">
                {group.label}
                <span className="h-px flex-1 bg-slate-200" aria-hidden />
                <span className="font-semibold tracking-normal text-slate-300">{group.items.length}</span>
              </h2>
              <ul className="alerts-list divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                <AnimatePresence initial={false}>
                  {group.items.map((n, i) => (
                    <NotificationRow
                      key={n.id}
                      notification={n}
                      index={i}
                      isNew={freshIds.has(n.id)}
                      onOpen={handleOpen}
                      onDismiss={handleDismiss}
                      onConnectionAction={handleConnectionAction}
                    />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}

      {toastsNode}
    </div>
  );
};

export default Notifications;