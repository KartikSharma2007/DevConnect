import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Users,
  MessageSquare,
  Bell,
  FolderGit2,
  Plus,
  ArrowRight,
  ArrowUpRight,
  RefreshCcw,
  Sparkles,
  MapPin,
  Check,
  Search,
  Rocket,
  Code2,
  Award,
  Activity,
} from 'lucide-react';
import { fetchProfile } from '../../store/slices/profileSlice';
import { fetchConversations } from '../../store/slices/chatSlice';
import { fetchNotifications } from '../../store/slices/notificationSlice';
import { fetchProjects } from '../../store/slices/projectSlice';
import { getMe } from '../../store/slices/authSlice';
import ActivityFeed from '../../components/ActivityFeed';
import { assignProjectCovers } from '../../utils/projectCovers';
import heroImage from '../../assets/dashboard-hero.webp';

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

/* Greeting follows the clock in India (IST) and refreshes on its own.
   Late night never says "Good night" - it says something friendlier instead. */
const IST_TZ = 'Asia/Kolkata';

const getGreeting = (date = new Date()) => {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: IST_TZ }).format(date)
  );
  if (hour >= 5 && hour < 12) return { text: 'Good morning', emoji: '👋' };
  if (hour >= 12 && hour < 17) return { text: 'Good afternoon', emoji: '👋' };
  if (hour >= 17 && hour < 21) return { text: 'Good evening', emoji: '👋' };
  return { text: 'Working late', emoji: '🌙' };
};

const todayLabel = (opts) => new Date().toLocaleDateString(undefined, { ...opts, timeZone: IST_TZ });

const useGreeting = () => {
  const [greeting, setGreeting] = useState(() => getGreeting());
  useEffect(() => {
    const tick = () =>
      setGreeting((prev) => {
        const next = getGreeting();
        return next.text === prev.text ? prev : next;
      });
    tick();
    const t = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return greeting;
};

const asList = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.results)) return value.results;
  return [];
};

const prettify = (value) =>
  (value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const fullName = (u) => [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.username || 'Developer';

// "5m", "1h", "3d", then a short date
const shortAgo = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d`;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

const STATUS_STYLES = {
  planning: 'bg-white/90 text-blue-700',
  recruiting: 'bg-white/90 text-emerald-700',
  active: 'bg-white/90 text-brand-dark',
  completed: 'bg-white/90 text-violet-700',
  archived: 'bg-white/90 text-slate-500',
};

const GRADIENTS = [
  'from-brand to-brand-dark',
  'from-indigo-500 to-violet-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-sky-400 to-blue-600',
];

const focusRing = 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25';

const useCountUp = (target, duration = 900) => {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);
  useEffect(() => {
    const from = fromRef.current;
    const delta = target - from;
    if (delta === 0) return undefined;
    if (reduce) {
      fromRef.current = target;
      setDisplay(target);
      return undefined;
    }
    let startTime;
    let frame;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const p = Math.min((ts - startTime) / duration, 1);
      setDisplay(Math.round(from + delta * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);
  return display;
};

/* Phone-sized screens only (matches the navbar's `md` breakpoint). Desktop/tablet-wide layout is untouched. */
const useIsMobile = () => {
  const query = '(max-width: 767px)';
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = (e) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
};

/* One calm, staggered reveal for the whole page */
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } } };
const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

/* ------------------------------------------------------------------ */
/* small building blocks                                               */
/* ------------------------------------------------------------------ */

const Avatar = ({ src, name, size = 'h-11 w-11', text = 'text-sm', seed = 0, ring = 'ring-2 ring-white' }) =>
  src ? (
    <img src={src} alt="" className={`${size} shrink-0 rounded-full object-cover ${ring}`} />
  ) : (
    <div
      className={`${size} ${text} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${
        GRADIENTS[seed % GRADIENTS.length]
      } font-bold text-white ${ring}`}
    >
      {(name?.[0] || '?').toUpperCase()}
    </div>
  );

const Card = ({ title, subtitle, action, icon: Icon, children, className = '' }) => (
  <motion.section
    variants={item}
    className={`overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-card ${className}`}
  >
    {(title || action) && (
      <header className="flex items-start justify-between gap-3 px-6 pb-2 pt-5">
        <div className="flex items-center gap-2.5">
          {Icon && <Icon size={21} className="shrink-0 text-brand" strokeWidth={2.2} />}
          <div>
            <h2 className="text-[1.08rem] font-extrabold leading-tight tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
        </div>
        {action}
      </header>
    )}
    {children}
  </motion.section>
);

const CardLink = ({ to, children }) => (
  <Link
    to={to}
    className={`group/link inline-flex shrink-0 items-center gap-1 rounded-lg px-1 py-0.5 text-[0.8rem] font-semibold text-brand-dark transition-colors hover:text-brand ${focusRing}`}
  >
    {children}
    <ArrowRight size={14} className="transition-transform group-hover/link:translate-x-0.5" />
  </Link>
);

const EmptyState = ({ icon: Icon, title, text, to, cta }) => (
  <div className="flex flex-col items-center px-6 pb-8 pt-4 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-indigo-50 text-brand">
      <Icon size={22} />
    </div>
    <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
    <p className="mt-1 max-w-[16rem] text-sm text-slate-500">{text}</p>
    {to && (
      <Link
        to={to}
        className={`mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-dark ${focusRing}`}
      >
        {cta} <ArrowRight size={13} />
      </Link>
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

/* DevConnect community-hub banner behind the greeting, with a dark fade so the text stays readable */
const HeroBackdrop = () => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    <img
      src={heroImage}
      alt=""
      decoding="async"
      className="h-full w-full object-cover object-center"
    />
    <div className="absolute inset-0 bg-gradient-to-r from-[#06202b]/95 via-[#0a2c3a]/75 to-[#0a2c3a]/25" />
    <div className="absolute inset-0 bg-gradient-to-t from-[#041a22]/55 via-transparent to-transparent" />
  </div>
);

const CompletionRing = ({ value }) => {
  const size = 92;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * pct) / 100 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#5eead4" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold leading-none tracking-tight">{pct}%</span>
        <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-wider text-slate-300">Profile</span>
      </div>
    </div>
  );
};

const Hero = ({ user, profile, summary, completion }) => {
  const greeting = useGreeting();
  const today = todayLabel({ weekday: 'long', month: 'long', day: 'numeric' });
  const name = user.first_name || user.username;
  const chips = [
    profile.role && prettify(profile.role),
    profile.experience_level && prettify(profile.experience_level),
    profile.availability && prettify(profile.availability),
  ].filter(Boolean);

  return (
    <motion.section
      variants={item}
      className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] text-white shadow-lg2"
    >
      <HeroBackdrop />

      <div className="relative z-10 flex flex-col gap-6 px-6 py-7 sm:px-9 sm:py-8 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <div className="relative shrink-0">
            <Avatar
              src={profile.avatar}
              name={name}
              size="h-24 w-24 sm:h-[116px] sm:w-[116px]"
              text="text-4xl"
              seed={user.id}
              ring="ring-4 ring-white/25"
            />
            {profile.availability && profile.availability !== 'not_looking' && (
              <span className="absolute bottom-1.5 right-1.5 h-5 w-5 rounded-full border-[3px] border-[#0b2a3a] bg-emerald-400" />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-[0.82rem] font-medium text-cyan-100/80">{today}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-[2.15rem]">
              {greeting.text}, {name} <span aria-hidden>{greeting.emoji}</span>
            </h1>
            <p className="mt-1 text-[0.98rem] text-slate-200/90">{profile.headline || summary}</p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {profile.location && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100 ring-1 ring-white/20 backdrop-blur">
                  <MapPin size={12} /> {profile.location}
                </span>
              )}
              {chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100 ring-1 ring-white/20 backdrop-blur"
                >
                  {c}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/projects/create"
                className={`inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 hover:bg-cyan-50 ${focusRing}`}
              >
                <Plus size={16} /> New Project
              </Link>
              <Link
                to="/developers"
                className={`inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15 ${focusRing}`}
              >
                <Search size={15} /> Find Developers
              </Link>
            </div>
          </div>
        </div>

        <Link
          to="/profile"
          className={`group hidden shrink-0 items-center gap-4 rounded-3xl bg-white/[0.09] p-4 pr-6 ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/[0.14] xl:flex ${focusRing}`}
        >
          <CompletionRing value={completion} />
          <div>
            <p className="text-[0.95rem] font-bold">{completion >= 100 ? 'Profile complete' : 'Complete your profile'}</p>
            <p className="mt-0.5 max-w-[11rem] text-xs text-slate-300">
              {completion >= 100 ? 'You are fully visible to others.' : 'A fuller profile gets noticed more.'}
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-cyan-200">
              Open profile
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </Link>
      </div>
    </motion.section>
  );
};

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

const StatCard = ({ to, label, hint, value, icon: Icon, surface, tile, chip, pulse }) => {
  const count = useCountUp(Number(value) || 0);
  return (
    <motion.div variants={item}>
      <Link
        to={to}
        className={`group relative flex h-full items-center gap-4 overflow-hidden rounded-[24px] p-5 ring-1 ring-black/[0.04] transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover ${surface} ${focusRing}`}
      >
        <div
          className={`relative flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${tile}`}
        >
          <Icon size={23} />
          {pulse && (
            <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-70" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-rose-500" />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[1.7rem] font-extrabold leading-none tracking-tight text-slate-900">{count}</div>
          <div className="mt-1.5 text-sm font-semibold text-slate-700">{label}</div>
          <div className="truncate text-xs text-slate-400">{hint}</div>
        </div>
        <span
          className={`absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${chip}`}
        >
          <ArrowUpRight size={14} strokeWidth={2.6} />
        </span>
      </Link>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

const ProjectCard = ({ project, cover }) => {
  const status = (project.status || '').toLowerCase();
  const tech = (project.technologies || []).map((t) => (typeof t === 'string' ? t : t?.name)).filter(Boolean);
  const bannerSrc = project.image || cover;

  return (
    <Link
      to={`/projects/${project.id}`}
      className={`group flex flex-col overflow-hidden rounded-[20px] border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-card-hover ${focusRing}`}
    >
      <div className="relative h-[116px] overflow-hidden bg-slate-100">
        {bannerSrc && (
          <img
            src={bannerSrc}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        {status && (
          <span
            className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold capitalize shadow-sm ${
              STATUS_STYLES[status] || 'bg-white/90 text-slate-500'
            }`}
          >
            {status}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate text-[0.95rem] font-bold text-slate-900 group-hover:text-brand-dark">
          {project.title || 'Untitled project'}
        </h3>
        <p className="mt-1 line-clamp-2 min-h-[2.4rem] text-[0.8rem] leading-snug text-slate-500">
          {project.short_description || project.description || 'No description yet.'}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {tech.slice(0, 2).map((t) => (
              <span key={t} className="truncate rounded-lg bg-slate-100 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-600">
                {t}
              </span>
            ))}
            {tech.length > 2 && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-500">
                +{tech.length - 2}
              </span>
            )}
          </div>
          {typeof project.member_count === 'number' && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-500">
              <Users size={13} /> {project.member_count}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

const ProjectSkeleton = () => (
  <div className="grid gap-4 px-6 pb-6 pt-2 sm:grid-cols-2">
    {[0, 1].map((i) => (
      <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-slate-100">
        <div className="h-24 bg-slate-100" />
        <div className="space-y-2 p-4">
          <div className="h-3.5 w-2/3 rounded bg-slate-200" />
          <div className="h-3 w-full rounded bg-slate-100" />
          <div className="h-3 w-4/5 rounded bg-slate-100" />
        </div>
      </div>
    ))}
  </div>
);

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

const ConversationRow = ({ conversation, currentUserId }) => {
  const other = conversation.participants?.find((p) => p.user?.id !== currentUserId) || conversation.participants?.[0];
  const name = fullName(other?.user);
  const last = conversation.last_message;
  const unread = conversation.unread_count || 0;
  const mine = last && last.sender_id === currentUserId;

  return (
    <Link
      to={`/messages/${conversation.id}`}
      className={`group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-slate-50 ${focusRing}`}
    >
      <Avatar src={other?.avatar} name={name} seed={other?.user?.id} size="h-10 w-10" ring="ring-1 ring-slate-200" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className={`truncate text-sm ${unread ? 'font-extrabold text-slate-900' : 'font-bold text-slate-800'}`}>{name}</span>
          <span className={`shrink-0 text-[0.72rem] ${unread ? 'font-bold text-brand' : 'text-slate-400'}`}>
            {shortAgo(last?.timestamp)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className={`truncate text-[0.82rem] ${unread ? 'font-medium text-slate-700' : 'text-slate-500'}`}>
            {last ? `${mine ? 'You: ' : ''}${last.content}` : 'No messages yet'}
          </p>
          {unread > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[0.68rem] font-bold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

/* ------------------------------------------------------------------ */
/* Promo carousel                                                      */
/* ------------------------------------------------------------------ */

const PROMOS = [
  {
    title: 'Build something together',
    text: 'Find teammates with the exact skills your next project needs.',
    to: '/developers',
    cta: 'Discover developers',
  },
  {
    title: 'Show off what you’ve built',
    text: 'Start a project and invite collaborators to join your team.',
    to: '/projects/create',
    cta: 'Start a project',
  },
  {
    title: 'Keep the momentum going',
    text: 'Reply to your conversations and stay close to your collaborators.',
    to: '/messages',
    cta: 'Open messages',
  },
];

const PromoCarousel = () => {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduce) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % PROMOS.length), 6500);
    return () => clearInterval(t);
  }, [reduce, index]);

  const promo = PROMOS[index];

  return (
    <motion.div
      variants={item}
      className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#0a8fa8] via-[#0b6fb3] to-indigo-600 p-6 text-white shadow-lg2"
    >
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.35),transparent)]" />
      <div aria-hidden className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-white/90">
        <Rocket size={78} strokeWidth={1.3} className="rotate-[8deg] drop-shadow-[0_10px_22px_rgba(8,47,73,0.45)]" />
      </div>

      <div className="relative min-h-[124px] pr-24">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <h3 className="text-[1.08rem] font-extrabold leading-tight">{promo.title}</h3>
            <p className="mt-1.5 text-[0.82rem] leading-snug text-white/85">{promo.text}</p>
            <Link
              to={promo.to}
              className={`mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[0.82rem] font-bold text-slate-900 transition hover:-translate-y-0.5 ${focusRing}`}
            >
              {promo.cta} <ArrowRight size={14} />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative mt-3 flex items-center gap-1.5" role="tablist" aria-label="Tips">
        {PROMOS.map((p, i) => (
          <button
            key={p.title}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Show tip ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/70'}`}
          />
        ))}
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Mobile layout (phones only, < 768px)                                */
/* ------------------------------------------------------------------ */

const noScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

const MobileHero = ({ user, profile, summary, completion, nextStep }) => {
  const greeting = useGreeting();
  const today = todayLabel({ weekday: 'long', month: 'short', day: 'numeric' });
  const name = user.first_name || user.username;
  const chips = [
    profile.location && { key: 'loc', label: profile.location, icon: true },
    profile.role && { key: 'role', label: prettify(profile.role) },
    profile.experience_level && { key: 'exp', label: prettify(profile.experience_level) },
    profile.availability && { key: 'av', label: prettify(profile.availability) },
  ].filter(Boolean);

  return (
    <motion.section
      variants={item}
      className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] text-white shadow-lg2"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <img src={heroImage} alt="" decoding="async" className="h-full w-full object-cover object-[86%_50%]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#06202b]/75 via-[#0a2c3a]/80 to-[#041a22]/95" />
      </div>

      <div className="relative z-10 p-5">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <Avatar
              src={profile.avatar}
              name={name}
              size="h-[68px] w-[68px]"
              text="text-2xl"
              seed={user.id}
              ring="ring-[3px] ring-white/30"
            />
            {profile.availability && profile.availability !== 'not_looking' && (
              <span className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-[3px] border-[#0b2a3a] bg-emerald-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[0.72rem] font-medium uppercase tracking-wide text-cyan-100/80">{today}</p>
            <h1 className="mt-0.5 text-[1.45rem] font-extrabold leading-tight tracking-tight">
              {greeting.text},
              <span className="block truncate">
                {name} <span aria-hidden>{greeting.emoji}</span>
              </span>
            </h1>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-[0.88rem] leading-snug text-slate-200/90">{profile.headline || summary}</p>

        {chips.length > 0 && (
          <div className={`-mx-5 mt-3.5 flex gap-2 overflow-x-auto px-5 ${noScrollbar}`}>
            {chips.map((c) => (
              <span
                key={c.key}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 ring-1 ring-white/20 backdrop-blur"
              >
                {c.icon && <MapPin size={12} />} {c.label}
              </span>
            ))}
          </div>
        )}

        <Link
          to="/profile"
          className={`mt-4 flex items-center gap-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-md active:bg-white/15 ${focusRing}`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold">{completion >= 100 ? 'Profile complete' : 'Profile strength'}</span>
              <span className="font-extrabold text-cyan-200">{completion}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-teal-300"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(0, Math.min(100, completion))}%` }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
              />
            </div>
            {nextStep && completion < 100 && (
              <p className="mt-1.5 truncate text-[0.72rem] text-slate-300">Next: {nextStep.label}</p>
            )}
          </div>
          <ArrowRight size={16} className="shrink-0 text-cyan-200" />
        </Link>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <Link
            to="/projects/create"
            className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-white px-3 text-[0.85rem] font-bold text-slate-900 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.6)] active:scale-[0.98] ${focusRing}`}
          >
            <Plus size={16} /> New Project
          </Link>
          <Link
            to="/developers"
            className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-white/30 bg-white/5 px-3 text-[0.85rem] font-semibold text-white backdrop-blur active:scale-[0.98] active:bg-white/15 ${focusRing}`}
          >
            <Search size={15} /> Find Devs
          </Link>
        </div>
      </div>
    </motion.section>
  );
};

const MobileStatTile = ({ to, short, value, icon: Icon, surface, tile, pulse }) => {
  const count = useCountUp(Number(value) || 0);
  return (
    <motion.div variants={item}>
      <Link
        to={to}
        className={`relative flex items-center gap-3 rounded-2xl p-3.5 ring-1 ring-black/[0.04] transition active:scale-[0.97] ${surface} ${focusRing}`}
      >
        <div className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ${tile}`}>
          <Icon size={20} />
          {pulse && (
            <span className="absolute -right-1 -top-1 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-70" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-rose-500" />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[1.45rem] font-extrabold leading-none tracking-tight text-slate-900">{count}</div>
          <div className="mt-1 truncate text-[0.78rem] font-semibold text-slate-600">{short}</div>
        </div>
      </Link>
    </motion.div>
  );
};

const MobileSection = ({ title, icon: Icon, to, cta = 'View all', children, flush = false }) => (
  <motion.section variants={item}>
    <div className="mb-2.5 flex items-center justify-between px-1">
      <h2 className="flex items-center gap-2 text-[1.02rem] font-extrabold tracking-tight text-slate-900">
        {Icon && <Icon size={18} className="text-brand" strokeWidth={2.2} />}
        {title}
      </h2>
      {to && (
        <Link to={to} className={`inline-flex items-center gap-1 rounded-lg py-1 pl-2 text-[0.8rem] font-semibold text-brand-dark ${focusRing}`}>
          {cta} <ArrowRight size={14} />
        </Link>
      )}
    </div>
    {flush ? children : (
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">{children}</div>
    )}
  </motion.section>
);

const MobilePromo = () => {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % PROMOS.length), 6500);
    return () => clearInterval(t);
  }, [reduce, index]);
  const promo = PROMOS[index];
  return (
    <motion.div
      variants={item}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a8fa8] via-[#0b6fb3] to-indigo-600 p-5 text-white shadow-lg2"
    >
      <Rocket aria-hidden size={54} strokeWidth={1.4} className="pointer-events-none absolute right-4 top-4 rotate-[8deg] text-white/35" />
      <div className="relative min-h-[104px] pr-14">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <h3 className="text-base font-extrabold leading-tight">{promo.title}</h3>
            <p className="mt-1 text-[0.8rem] leading-snug text-white/85">{promo.text}</p>
            <Link
              to={promo.to}
              className={`mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-[0.8rem] font-bold text-slate-900 active:scale-[0.97] ${focusRing}`}
            >
              {promo.cta} <ArrowRight size={14} />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="relative mt-2 flex items-center gap-1.5" role="tablist" aria-label="Tips">
        {PROMOS.map((p, i) => (
          <button
            key={p.title}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Show tip ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/45'}`}
          />
        ))}
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const Dashboard = () => {
  const dispatch = useDispatch();
  const reduce = useReducedMotion();
  const isMobile = useIsMobile();
  const { user, isLoading: authLoading } = useSelector((state) => state.auth);
  const { profile } = useSelector((state) => state.profile);
  const { conversations } = useSelector((state) => state.chat);
  const { unreadCount } = useSelector((state) => state.notification);
  const projectState = useSelector((state) => state.project);
  const [userLoading, setUserLoading] = useState(false);
  const userLoadingRef = useRef(false);

  useEffect(() => {
    if (!user && !userLoadingRef.current) {
      setUserLoading(true);
      userLoadingRef.current = true;
      dispatch(getMe()).then(() => setUserLoading(false));
    }
    if (user) {
      dispatch(fetchProfile());
      dispatch(fetchConversations());
      dispatch(fetchNotifications());
      dispatch(fetchProjects());
    }
  }, [dispatch, user]);

  const profileData = useMemo(() => profile || {}, [profile]);

  const skills = useMemo(
    () =>
      (profileData.skills || profileData.user_skills || [])
        .map((s) => ({
          name: s?.skill?.name || s?.name || s?.skill_name,
          level: s?.proficiency,
        }))
        .filter((s) => s.name),
    [profileData]
  );

  const projects = useMemo(() => asList(projectState?.projects).slice(0, 4), [projectState?.projects]);
  const projectCovers = useMemo(() => assignProjectCovers(projects), [projects]);
  const conversationList = useMemo(() => asList(conversations), [conversations]);
  const unreadMessages = useMemo(
    () => conversationList.reduce((sum, c) => sum + (c.unread_count || 0), 0),
    [conversationList]
  );
  const connections = profileData.connectionsCount || 0;

  const checklist = useMemo(
    () => [
      { label: 'Add a profile photo', done: Boolean(profileData.avatar) },
      { label: 'Write a headline', done: Boolean(profileData.headline) },
      { label: 'Tell people about yourself', done: Boolean(profileData.bio) },
      { label: 'Add your location', done: Boolean(profileData.location) },
      { label: 'Add at least 3 skills', done: skills.length >= 3 },
      { label: 'Link your GitHub', done: Boolean(profileData.github_url) },
    ],
    [profileData, skills.length]
  );
  const doneCount = checklist.filter((c) => c.done).length;
  const completion =
    typeof profileData.profile_completion === 'number' && profileData.profile_completion > 0
      ? profileData.profile_completion
      : Math.round((doneCount / checklist.length) * 100);

  if (!user && (userLoading || authLoading)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-slate-400">
        <div className="relative h-10 w-10">
          <div className="absolute inset-0 rounded-full border-[3px] border-slate-200" />
          <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-brand" />
        </div>
        <p className="text-sm">Loading your dashboard…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">We couldn’t load your account</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            Check your connection and try again. If it keeps happening, sign out and sign back in.
          </p>
        </div>
        <button
          onClick={() => {
            setUserLoading(true);
            userLoadingRef.current = false;
            dispatch(getMe()).then(() => setUserLoading(false));
          }}
          className={`flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark ${focusRing}`}
        >
          <RefreshCcw size={15} />
          Try again
        </button>
      </div>
    );
  }

  const summaryParts = [];
  if (unreadCount) summaryParts.push(`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`);
  if (unreadMessages) summaryParts.push(`${unreadMessages} unread message${unreadMessages === 1 ? '' : 's'}`);
  const summary = summaryParts.length ? `You have ${summaryParts.join(' and ')}.` : 'You’re all caught up.';

  const stats = [
    {
      to: '/developers',
      label: 'Connections',
      short: 'Connections',
      hint: 'Grow your network',
      value: connections,
      icon: Users,
      surface: 'bg-indigo-50',
      tile: 'from-indigo-400 to-violet-600 shadow-indigo-500/30',
      chip: 'bg-indigo-100 text-indigo-600',
    },
    {
      to: '/messages',
      label: 'Unread Messages',
      short: 'Messages',
      hint: `${conversationList.length} conversation${conversationList.length === 1 ? '' : 's'}`,
      value: unreadMessages,
      icon: MessageSquare,
      surface: 'bg-emerald-50',
      tile: 'from-emerald-400 to-teal-600 shadow-emerald-500/30',
      chip: 'bg-emerald-100 text-emerald-600',
      pulse: unreadMessages > 0,
    },
    {
      to: '/notifications',
      label: 'Unread alerts',
      short: 'Alerts',
      hint: unreadCount ? 'Needs your attention' : 'Nothing new',
      value: unreadCount || 0,
      icon: Bell,
      surface: 'bg-rose-50',
      tile: 'from-rose-400 to-rose-600 shadow-rose-500/30',
      chip: 'bg-rose-100 text-rose-600',
      pulse: unreadCount > 0,
    },
    {
      to: '/profile',
      label: 'Skills',
      short: 'Skills',
      hint: skills.length ? 'On your profile' : 'Add your first skill',
      value: skills.length,
      icon: Sparkles,
      surface: 'bg-brand-light',
      tile: 'from-teal-400 to-brand-dark shadow-teal-500/30',
      chip: 'bg-brand/15 text-brand-dark',
    },
  ];

  if (isMobile) {
    const nextStep = checklist.find((c) => !c.done);
    return (
      <motion.div
        variants={container}
        initial={reduce ? false : 'hidden'}
        animate="show"
        className="mx-auto w-full space-y-6 pb-6"
      >
        <MobileHero user={user} profile={profileData} summary={summary} completion={completion} nextStep={nextStep} />

        <div className="grid grid-cols-2 gap-3">
          {stats.map((st) => (
            <MobileStatTile key={st.label} {...st} />
          ))}
        </div>

        <MobileSection title="Latest Projects" icon={FolderGit2} to="/projects" cta="Browse" flush>
          {projects.length > 0 ? (
            <div className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 ${noScrollbar}`}>
              {projects.map((p) => (
                <div key={p.id} className="w-[78%] max-w-[300px] shrink-0 snap-start">
                  <ProjectCard project={p} cover={projectCovers[p.id]} />
                </div>
              ))}
            </div>
          ) : projectState?.loading ? (
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">
              <ProjectSkeleton />
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">
              <EmptyState
                icon={FolderGit2}
                title="No projects yet"
                text="Start one and invite collaborators, or join an existing project."
                to="/projects/create"
                cta="Create a project"
              />
            </div>
          )}
        </MobileSection>

        <MobileSection title="Messages" icon={MessageSquare} to="/messages">
          {conversationList.length > 0 ? (
            <div className="divide-y divide-slate-100 p-1.5">
              {conversationList.slice(0, 3).map((c) => (
                <ConversationRow key={c.id} conversation={c} currentUserId={user.id} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              text="Connect with a developer to start chatting."
              to="/developers"
              cta="Find developers"
            />
          )}
        </MobileSection>

        <MobileSection title="Recent Activity" icon={Activity} to="/notifications" cta="All">
          <div className="pb-1">
            <ActivityFeed limit={4} />
          </div>
        </MobileSection>

        <MobileSection title="Your Skills" icon={Sparkles} to="/profile" cta="Edit">
          {skills.length > 0 ? (
            <div className="flex flex-wrap gap-2 p-4">
              {skills.slice(0, 10).map(({ name, level }) => (
                <span
                  key={name}
                  title={level ? prettify(level) : undefined}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1.5 text-xs font-semibold text-brand-dark"
                >
                  <Code2 size={12} /> {name}
                </span>
              ))}
              {skills.length > 10 && (
                <Link
                  to="/profile"
                  className={`rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 ${focusRing}`}
                >
                  +{skills.length - 10} more
                </Link>
              )}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No skills added"
              text="Skills help other developers find you."
              to="/profile"
              cta="Add skills"
            />
          )}
        </MobileSection>

        <MobilePromo />
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={container}
      initial={reduce ? false : 'hidden'}
      animate="show"
      className="mx-auto w-full max-w-[1320px] space-y-6"
    >
      <Hero user={user} profile={profileData} summary={summary} completion={completion} />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* Main grid */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ------------------------- left column ------------------------- */}
        <div className="min-w-0 space-y-6">
          <Card
            title="Latest Projects"
            subtitle="Fresh ideas looking for collaborators"
            action={<CardLink to="/projects">Browse all</CardLink>}
          >
            {projects.length > 0 ? (
              <div className="grid gap-4 px-6 pb-6 pt-3 sm:grid-cols-2">
                {projects.map((p) => (
                  <ProjectCard key={p.id} project={p} cover={projectCovers[p.id]} />
                ))}
              </div>
            ) : projectState?.loading ? (
              <ProjectSkeleton />
            ) : (
              <EmptyState
                icon={FolderGit2}
                title="No projects yet"
                text="Start one and invite collaborators, or join an existing project."
                to="/projects/create"
                cta="Create a project"
              />
            )}
          </Card>

          <Card
            title="Recent Activity"
            icon={Activity}
            action={<CardLink to="/notifications">All activity</CardLink>}
          >
            <div className="pb-2">
              <ActivityFeed limit={6} />
            </div>
          </Card>
        </div>

        {/* ------------------------- right column ------------------------ */}
        <aside className="grid min-w-0 content-start gap-6 lg:grid-cols-2 xl:grid-cols-1">
          <Card title="Messages" action={<CardLink to="/messages">View all</CardLink>}>
            {conversationList.length > 0 ? (
              <div className="px-3 pb-3 pt-1">
                {conversationList.slice(0, 5).map((c) => (
                  <ConversationRow key={c.id} conversation={c} currentUserId={user.id} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={MessageSquare}
                title="No conversations yet"
                text="Connect with a developer to start chatting."
                to="/developers"
                cta="Find developers"
              />
            )}
          </Card>

          {doneCount < checklist.length && (
            <Card className="relative">
              <div className="px-6 pb-3 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[1.08rem] font-extrabold leading-tight tracking-tight text-slate-900">Level up your profile</h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {doneCount} of {checklist.length} steps done
                    </p>
                  </div>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg shadow-orange-500/30 ring-4 ring-amber-100">
                    <Award size={24} />
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-brand to-teal-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${(doneCount / checklist.length) * 100}%` }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
                  />
                </div>
              </div>
              <ul className="space-y-0.5 px-3 pb-4 pt-1">
                {checklist.map((step) => (
                  <li key={step.label}>
                    <Link
                      to="/profile"
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-slate-50 ${focusRing}`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          step.done ? 'bg-emerald-500 text-white' : 'border-2 border-slate-200 text-transparent'
                        }`}
                      >
                        {step.done && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className={step.done ? 'text-slate-500' : 'font-semibold text-slate-800'}>{step.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Your Skills" action={<CardLink to="/profile">Edit</CardLink>}>
            {skills.length > 0 ? (
              <div className="flex flex-wrap gap-2 px-6 pb-6 pt-2">
                {skills.slice(0, 12).map(({ name, level }) => (
                  <span
                    key={name}
                    title={level ? prettify(level) : undefined}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand hover:text-white"
                  >
                    <Code2 size={12} /> {name}
                  </span>
                ))}
                {skills.length > 12 && (
                  <Link
                    to="/profile"
                    className={`rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-200 ${focusRing}`}
                  >
                    +{skills.length - 12} more
                  </Link>
                )}
              </div>
            ) : (
              <EmptyState
                icon={Sparkles}
                title="No skills added"
                text="Skills help other developers find you."
                to="/profile"
                cta="Add skills"
              />
            )}
          </Card>

          <div className="lg:col-span-2 xl:col-span-1">
            <PromoCarousel />
          </div>
        </aside>
      </div>
    </motion.div>
  );
};

export default Dashboard;