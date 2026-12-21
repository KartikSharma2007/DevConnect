import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, UserPlus, UserCheck, GitCommit, MessageSquare, Bell, ArrowRight } from 'lucide-react';

// Icon + colour per activity type (colours have dark-theme overrides in index.css)
const KINDS = {
  project_join: { icon: UserPlus, tile: 'bg-violet-100 text-violet-600' },
  skill_added: { icon: Plus, tile: 'bg-emerald-100 text-emerald-600' },
  project_shipped: { icon: GitCommit, tile: 'bg-indigo-100 text-indigo-600' },
  post_created: { icon: MessageSquare, tile: 'bg-sky-100 text-sky-600' },
};

const kindFor = (n) => {
  if (KINDS[n.verb]) return KINDS[n.verb];
  if (/connection|accepted/i.test(n.description || n.verb || '')) {
    return { icon: UserCheck, tile: 'bg-emerald-100 text-emerald-600' };
  }
  return { icon: Bell, tile: 'bg-slate-100 text-slate-500' };
};

// Split into a bold actor and the rest so the feed scans like a timeline
const getActivityParts = (n) => {
  const actor = n.actor?.username;
  switch (n.verb) {
    case 'project_join':
      return { actor, text: `joined “${n.target?.title || 'a project'}”` };
    case 'skill_added':
      return { actor, text: `added the skill ${n.target?.name || ''}`.trim() };
    case 'project_shipped':
      return { actor, text: `shipped an update to “${n.target?.title || 'a project'}”` };
    case 'post_created':
      return { actor, text: `shared a ${n.post_type?.replace('_', ' ') || 'post'}` };
    default: {
      const desc = n.description || 'New activity';
      if (actor && desc.toLowerCase().startsWith(actor.toLowerCase())) {
        return { actor, text: desc.slice(actor.length).trim() };
      }
      return { actor: null, text: desc };
    }
  }
};

const timeAgo = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const diff = Date.now() - date.getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

// Notifications are fetched by the Dashboard; this component only renders them.
const ActivityFeed = ({ limit = 8 }) => {
  const { notifications, loading, error } = useSelector((state) => state.notification);

  const items = useMemo(
    () =>
      [...(notifications || [])]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit),
    [notifications, limit]
  );

  if (loading && items.length === 0) {
    return (
      <div className="space-y-3 px-6 pb-6 pt-2" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="h-9 w-9 animate-pulse rounded-full bg-slate-100" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="mx-6 mb-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
        We couldn’t load your activity. Refresh the page to try again.
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-6 pb-7 pt-3">
        <p className="text-sm font-medium text-slate-700">Nothing new yet</p>
        <p className="mt-1 text-sm text-slate-500">
          When developers join your projects, add skills or ship updates, it shows up here.
        </p>
        <Link
          to="/developers"
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark"
        >
          Find developers to follow
          <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  return (
    <ul className="px-4 pb-3 pt-1">
      {items.map((n, i) => {
        const { icon: Icon, tile } = kindFor(n);
        const { actor, text } = getActivityParts(n);
        const unread = n.is_read === false;
        return (
          <motion.li
            key={n.id}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.35 + i * 0.07, type: 'spring', stiffness: 140, damping: 18 }}
            className="group flex items-center gap-3.5 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-slate-50"
          >
            <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tile}`}>
              <Icon size={15} strokeWidth={2.4} />
              {unread && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand" aria-label="Unread" />
              )}
            </span>
            <p className={`min-w-0 flex-1 truncate text-sm ${unread ? 'text-slate-900' : 'text-slate-600'}`}>
              {actor && <span className="font-bold text-slate-900">{actor} </span>}
              <span className={unread ? 'font-medium' : ''}>{text}</span>
            </p>
            <time dateTime={n.timestamp} className="shrink-0 text-xs text-slate-400">
              {timeAgo(n.timestamp)}
            </time>
          </motion.li>
        );
      })}
    </ul>
  );
};

export default ActivityFeed;