import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Pencil, Trash2, Award, ExternalLink, X, MapPin, FolderGit2, Users, ArrowRight, ArrowUpRight,
  Plus, Check, GraduationCap, Monitor, Server, Database, Code2, Brain, Cloud, Workflow, Sparkles,
  ChevronDown, Calendar,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { GithubIcon } from '../BrandIcons';
import { formatMonthYear, formatRange, durationText } from '../../utils/dates';
import { EMPLOYMENT_TYPE_OPTIONS, labelFor } from './options';
import { OrgLogo, SkillIcon } from './OrgLogo';

/* ================================================================== */
/* Shared design kit for the own-profile and public-profile pages      */
/* ================================================================== */

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25';

export const hostOf = (url) => {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return String(url || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
};

/* ----------------------------- metadata ----------------------------- */

export const LEVELS = {
  beginner: { index: 1, label: 'Beginner' },
  intermediate: { index: 2, label: 'Intermediate' },
  advanced: { index: 3, label: 'Advanced' },
  expert: { index: 4, label: 'Expert' },
};

// Class names are spelled out in full so Tailwind can see them
export const CATEGORIES = {
  frontend: { label: 'Frontend', icon: Monitor, tile: 'bg-sky-50 text-sky-600', bar: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 ring-sky-200' },
  backend: { label: 'Backend', icon: Server, tile: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  database: { label: 'Database', icon: Database, tile: 'bg-amber-50 text-amber-600', bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-200' },
  programming: { label: 'Languages', icon: Code2, tile: 'bg-indigo-50 text-indigo-600', bar: 'bg-indigo-500', chip: 'bg-indigo-50 text-indigo-700 ring-indigo-200' },
  ai: { label: 'AI / ML', icon: Brain, tile: 'bg-violet-50 text-violet-600', bar: 'bg-violet-500', chip: 'bg-violet-50 text-violet-700 ring-violet-200' },
  cloud: { label: 'Cloud', icon: Cloud, tile: 'bg-cyan-50 text-cyan-600', bar: 'bg-cyan-500', chip: 'bg-cyan-50 text-cyan-700 ring-cyan-200' },
  devops: { label: 'DevOps', icon: Workflow, tile: 'bg-rose-50 text-rose-600', bar: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-200' },
  other: { label: 'Other', icon: Sparkles, tile: 'bg-slate-100 text-slate-600', bar: 'bg-slate-500', chip: 'bg-slate-100 text-slate-600 ring-slate-200' },
};
export const categoryKey = (skill) => (CATEGORIES[skill?.category] ? skill.category : 'other');
export const categoryOf = (skill) => CATEGORIES[categoryKey(skill)];

const TILE_TONES = [
  'from-brand to-brand-dark',
  'from-indigo-500 to-violet-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-sky-400 to-blue-600',
];

/* ----------------------------- primitives ----------------------------- */

export const Reveal = ({ children, delay = 0, className = '' }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
};

/* Letter / icon tile used as a "logo" for companies, schools, projects */
export const LetterTile = ({ text, icon: Icon, seed = 0, className = 'h-12 w-12' }) => (
  <div
    className={`relative z-10 flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
      TILE_TONES[seed % TILE_TONES.length]
    } text-lg font-bold text-white shadow-sm ring-4 ring-white ${className}`}
  >
    {Icon ? <Icon size={20} /> : (text || '?').trim().charAt(0).toUpperCase()}
  </div>
);

export const Description = ({ text, className = '' }) =>
  text ? (
    <p className={`mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600 ${className}`}>{text}</p>
  ) : null;

/* Edit / delete pair that stays out of the way until hover or focus */
export const ItemActions = ({ onEdit, onDelete, label }) => (
  <div className="flex shrink-0 flex-col items-start gap-0.5 opacity-100 transition-opacity sm:flex-row sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
    <button
      type="button"
      onClick={onEdit}
      aria-label={`Edit ${label}`}
      className={`flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-brand-light hover:text-brand-dark ${focusRing}`}
    >
      <Pencil size={15} />
    </button>
    <button
      type="button"
      onClick={onDelete}
      aria-label={`Delete ${label}`}
      className={`flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 ${focusRing}`}
    >
      <Trash2 size={15} />
    </button>
  </div>
);

/* ----------------------------- cards ----------------------------- */

export const SectionCard = ({ id, icon: Icon, title, count, subtitle, onAdd, addLabel = 'Add', onEdit, children, className = '' }) => (
  <section
    id={id}
    className={`scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-8 ${className}`}
  >
    <header className="mb-6 flex items-center gap-3">
      {Icon && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
          <Icon size={19} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
          {title}
          {typeof count === 'number' && count > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">{count}</span>
          )}
        </h2>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`${addLabel} ${title}`}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark ${focusRing}`}
        >
          <Plus size={14} /> {addLabel}
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title}`}
          className={`flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark ${focusRing}`}
        >
          <Pencil size={15} />
        </button>
      )}
    </header>
    {children}
  </section>
);

export const SideCard = ({ title, icon: Icon, onEdit, children, className = '' }) => (
  <div className={`rounded-3xl border border-slate-200/80 bg-white p-5 shadow-card ${className}`}>
    <div className="mb-3.5 flex items-center gap-2">
      {Icon && <Icon size={14} className="text-slate-400" />}
      <h3 className="flex-1 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-slate-400">{title}</h3>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title}`}
          className={`flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-brand-light hover:text-brand-dark ${focusRing}`}
        >
          <Pencil size={13} />
        </button>
      )}
    </div>
    {children}
  </div>
);

export const EmptyState = ({ text, actionLabel, onAction }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
    <p className="mx-auto max-w-sm text-sm leading-relaxed text-slate-500">{text}</p>
    {onAction && (
      <button
        type="button"
        onClick={onAction}
        className={`mt-4 inline-flex items-center gap-1.5 rounded-full border border-brand/40 px-4 py-1.5 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand-light ${focusRing}`}
      >
        <Plus size={14} /> {actionLabel}
      </button>
    )}
  </div>
);

/* ----------------------------- hero ----------------------------- */

export const Stat = ({ value, label, to }) => {
  const content = (
    <>
      <p className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]">{value}</p>
      <p className="mt-0.5 text-[0.58rem] font-bold uppercase tracking-[0.06em] text-slate-400 sm:text-[0.68rem] sm:tracking-[0.14em]">{label}</p>
    </>
  );
  const className = 'block px-1 py-4 text-center transition-colors hover:bg-slate-50 sm:px-3 sm:py-5';
  return to ? <Link to={to} className={className}>{content}</Link> : <div className={className}>{content}</div>;
};

export const Chip = ({ tone = 'slate', icon: Icon, children }) => {
  const tones = {
    brand: 'bg-brand-light text-brand-dark',
    indigo: 'bg-indigo-50 text-indigo-700',
    slate: 'bg-slate-100 text-slate-600',
    green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
};

export const LiveDot = ({ className = '' }) => (
  <span className={`relative flex h-2 w-2 ${className}`}>
    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
  </span>
);

/*
  Hero: cover band, overlapping avatar, identity block, action cluster, stat strip.
  Slots: coverLeft / coverRight (buttons on the cover), avatarBadge (camera button etc.),
  actions (right side), meta (chip row), children (below meta).
*/
export const ProfileHero = ({
  avatar, avatarAlt, onAvatarClick, avatarBadge, statusDot,
  name, username, headline, headlineFallback,
  coverLeft, coverRight, actions, meta, stats = [], note,
}) => {
  const Avatar = onAvatarClick ? 'button' : 'div';
  return (
    <section className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-card">
      {/* cover */}
      <div className="relative h-40 overflow-hidden bg-[#071a26] sm:h-52">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(600px 260px at 10% -10%, rgba(34,211,238,0.30), transparent 65%), radial-gradient(520px 280px at 95% 120%, rgba(99,102,241,0.38), transparent 65%), linear-gradient(120deg, #06121d 0%, #0b2a3a 55%, #0a4a58 100%)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_70%_20%,black_15%,transparent_72%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-brand via-indigo-400 to-brand opacity-90" />
        <div className="relative z-10 flex items-start justify-between gap-3 p-4 sm:p-6">
          <div>{coverLeft}</div>
          <div className="flex items-center gap-2">{coverRight}</div>
        </div>
      </div>

      <div className="px-6 sm:px-10">
        <div className="-mt-16 flex flex-col gap-5 sm:-mt-20 md:flex-row md:items-start">
          {/* avatar */}
          <div className="relative shrink-0 self-start">
            <Avatar
              {...(onAvatarClick ? { type: 'button', onClick: onAvatarClick, 'aria-label': `View ${name}'s photo` } : {})}
              className={`group relative block h-32 w-32 rounded-full sm:h-40 sm:w-40 ${onAvatarClick ? focusRing : ''}`}
            >
              <span aria-hidden className="absolute -inset-1.5 rounded-full bg-gradient-to-br from-brand via-sky-400 to-indigo-500" />
              <img
                src={avatar}
                alt={avatarAlt}
                className="relative h-full w-full rounded-full bg-white object-contain p-1 ring-4 ring-white transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </Avatar>
            {statusDot && (
              <span
                className="absolute bottom-2 right-2 h-5 w-5 rounded-full border-[3px] border-white bg-emerald-500 sm:bottom-3 sm:right-3"
                title={statusDot}
              />
            )}
            {avatarBadge}
          </div>

          {/* identity */}
          <div className="min-w-0 flex-1 md:pt-[5.5rem]">
            <h1 className="truncate text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{name}</h1>
            {username && <p className="mt-0.5 text-sm font-medium text-slate-400">@{username}</p>}
            {headline ? (
              <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">{headline}</p>
            ) : (
              headlineFallback
            )}
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5 md:pt-24">{actions}</div>}
        </div>

        {note}

        {meta && <div className="mt-5 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>

      {stats.length > 0 && (
        <div
          className="mt-6 grid divide-x divide-slate-100 border-t border-slate-100"
          style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
        >
          {stats.map(([label, value, to]) => (
            <Stat key={label} label={label} value={value} to={to} />
          ))}
        </div>
      )}
    </section>
  );
};

/* Round icon button used on the dark cover */
export const CoverButton = ({ as: Tag = 'button', children, className = '', ...props }) => (
  <Tag
    {...props}
    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm transition hover:bg-white/20 ${focusRing} ${className}`}
  >
    {children}
  </Tag>
);

/* ----------------------------- section tabs ----------------------------- */

/* Sticky pill navigation with scroll-spy. items: [{ id, label }] */
export const SectionTabs = ({ items }) => {
  const [active, setActive] = useState(items[0]?.id);
  const reduce = useReducedMotion();
  const key = items.map((i) => i.id).join('|');

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean);
    if (!els.length || typeof IntersectionObserver === 'undefined') return undefined;
    const seen = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : null));
        const visible = [...seen.entries()].filter(([, top]) => top !== null).sort((a, b) => a[1] - b[1]);
        if (visible.length) setActive(visible[0][0]);
      },
      { rootMargin: '-90px 0px -60% 0px', threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (items.length < 2) return null;

  const go = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setActive(id);
  };

  return (
    <nav
      aria-label="Profile sections"
      className="sticky top-3 z-30 -mx-1 hidden overflow-x-auto rounded-full border border-slate-200/80 bg-white/90 px-1.5 py-1.5 shadow-card backdrop-blur-md [scrollbar-width:none] md:block [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex min-w-max items-center gap-1">
        {items.map((item) => {
          const on = active === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => go(item.id)}
                aria-current={on ? 'true' : undefined}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${focusRing} ${
                  on ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export const MobileProfileAccordion = ({ items = [] }) => {
  const [openId, setOpenId] = useState(items[0]?.id || null);

  useEffect(() => {
    if (openId && !items.some((item) => item.id === openId)) {
      setOpenId(items[0]?.id || null);
    }
  }, [items, openId]);

  return (
    <div className="space-y-3 md:hidden">
      {items.map((item) => {
        const open = openId === item.id;
        const Icon = item.icon;
        return (
          <section key={item.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
            <button
              type="button"
              onClick={() => setOpenId(open ? null : item.id)}
              aria-expanded={open}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
            >
              {Icon && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
                  <Icon size={18} />
                </span>
              )}
              <span className="min-w-0 flex-1 text-[15px] font-bold text-slate-900">{item.title}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">{item.count}</span>
              )}
              <ChevronDown
                size={18}
                className={`shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </button>
            {open && (
              <div className="border-t border-slate-100 px-4 py-4">
                {item.children}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

/* ----------------------------- experience ----------------------------- */

export const ExperienceList = ({ items = [], editable, onEdit, onDelete }) => (
  <ol className="relative space-y-6 before:absolute before:bottom-4 before:left-5 before:top-4 before:w-px before:bg-gradient-to-b before:from-brand/50 before:via-slate-200 before:to-transparent md:space-y-8 md:before:left-6">
    {items.map((item, i) => {
      const type = labelFor(EMPLOYMENT_TYPE_OPTIONS, item.employment_type);
      const duration = durationText(item.start_date, item.is_current ? null : item.end_date);
      const range = formatRange(item.start_date, item.end_date, item.is_current);
      return (
        <li key={item.id} className="group relative flex flex-col md:flex-row md:gap-4">
          {/* on phones the description drops below this row and uses the full width; `md:contents` keeps the desktop row exactly as before */}
          <div className="flex gap-3 md:contents">
            <OrgLogo name={item.company} domain={item.company_domain} seed={i} className="h-10 w-10 md:h-12 md:w-12" />
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold leading-snug text-slate-900">{item.title}</h3>
                {item.is_current && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
                    Current
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-700">
                {item.company}
                {type ? <span className="font-normal text-slate-500"> · {type}</span> : null}
              </p>

              {/* desktop meta line */}
              <p className="mt-0.5 hidden flex-wrap items-center gap-x-1.5 text-sm text-slate-400 md:flex">
                <span>{range}</span>
                {duration && <span>· {duration}</span>}
                {item.location && (
                  <span className="inline-flex items-center gap-1">
                    · <MapPin size={12} /> {item.location}
                  </span>
                )}
              </p>

              {/* phone meta: one fact per line, with icons, no stray separators */}
              <ul className="mt-1.5 space-y-1 text-[0.82rem] text-slate-500 md:hidden">
                <li className="flex items-start gap-1.5">
                  <Calendar size={13} className="mt-0.5 shrink-0 text-slate-400" />
                  <span>
                    {range}
                    {duration && <span className="whitespace-nowrap text-slate-400"> · {duration}</span>}
                  </span>
                </li>
                {item.location && (
                  <li className="flex items-start gap-1.5">
                    <MapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>{item.location}</span>
                  </li>
                )}
              </ul>

              <Description text={item.description} className="hidden md:block" />
            </div>
            {editable && <ItemActions label={item.title} onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />}
          </div>
          <Description text={item.description} className="pl-[3.25rem] md:hidden" />
        </li>
      );
    })}
  </ol>
);

/* ----------------------------- education ----------------------------- */

export const EducationList = ({ items = [], editable, onEdit, onDelete }) => (
  <div className="grid gap-0 divide-y divide-slate-100 md:grid-cols-2 md:gap-4 md:divide-y-0">
    {items.map((item, i) => {
      const degree = [item.degree, item.field_of_study].filter(Boolean).join(', ');
      const range = formatRange(item.start_date, item.end_date, false);
      return (
        <div
          key={item.id}
          className="group relative py-4 first:pt-0 last:pb-0 md:rounded-2xl md:border md:border-slate-200 md:bg-slate-50/50 md:p-4 md:first:pt-4 md:last:pb-4"
        >
          <div className="flex items-start gap-3">
            <OrgLogo name={item.school} domain={item.school_domain} icon={GraduationCap} seed={i + 2} className="h-10 w-10 md:h-11 md:w-11" />
            <div className="min-w-0 flex-1">
              <h3 className="font-bold leading-snug text-slate-900">{item.school}</h3>
              {degree && <p className="text-sm text-slate-700">{degree}</p>}
              {range && (
                <p className="mt-0.5 flex items-center gap-1.5 text-[0.82rem] text-slate-500 md:text-xs md:text-slate-400">
                  <Calendar size={13} className="shrink-0 text-slate-400 md:hidden" /> {range}
                </p>
              )}
              {item.grade && (
                <span className="mt-2 inline-block rounded-full bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 md:bg-white">
                  Grade: {item.grade}
                </span>
              )}
            </div>
            {editable && <ItemActions label={item.school} onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />}
          </div>
          <Description text={item.description} className="pl-[3.25rem] md:pl-0" />
        </div>
      );
    })}
  </div>
);

/* ----------------------------- projects ----------------------------- */

const isOwnedProject = (item) =>
  item.owner !== undefined || item.category !== undefined || item.short_description !== undefined;

const projectTech = (item) =>
  (Array.isArray(item.technologies) ? item.technologies : [])
    .map((t) => (typeof t === 'string' ? t : t?.name))
    .filter(Boolean);

const projectLinks = (item) => {
  const out = [];
  const live = item.project_url || item.live_url || item.demo_url;
  const code = item.repo_url || item.github_url;
  if (live) out.push({ url: live, label: 'Live', icon: ExternalLink, primary: true });
  if (code) out.push({ url: code, label: 'Code', icon: GithubIcon });
  return out;
};

const STATUS_TONE = {
  active: 'bg-emerald-50 text-emerald-700',
  recruiting: 'bg-brand-light text-brand-dark',
  completed: 'bg-slate-100 text-slate-700',
  planning: 'bg-amber-50 text-amber-700',
};

export const ProjectGrid = ({ items = [], editable, onEdit, onDelete, navigate }) => (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
    {items.map((item, i) => {
      const owned = isOwnedProject(item);
      const links = projectLinks(item);
      const tech = projectTech(item);
      const description = item.description || item.short_description || item.full_description || '';
      const range = formatRange(item.start_date || item.created_at?.split('T')[0], item.end_date, false);
      const image = item.image && item.image !== 'null' ? item.image : null;
      const detailPath = navigate && owned ? `/projects/${item.id}` : null;
      const open = (e) => {
        if (e.target.closest('a') || e.target.closest('button')) return;
        if (detailPath) navigate(detailPath);
        else if (links[0]) window.open(links[0].url, '_blank', 'noopener,noreferrer');
      };
      const clickable = !!detailPath || links.length > 0;

      return (
        <article
          key={`${owned ? 'o' : 'p'}-${item.id}`}
          onClick={open}
          className={`group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-card-hover ${
            clickable ? 'cursor-pointer' : ''
          }`}
        >
          <div className="relative h-36 overflow-hidden bg-slate-100">
            {image ? (
              <img src={image} alt={`${item.title} screenshot`} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            ) : (
              <div className={`relative h-full w-full bg-gradient-to-br ${TILE_TONES[(i + 1) % TILE_TONES.length]}`}>
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-25"
                  style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '16px 16px' }}
                />
                <FolderGit2 size={34} className="absolute bottom-4 left-5 text-white/85" />
              </div>
            )}
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-0.5 text-[0.68rem] font-semibold text-white backdrop-blur-sm">
              {owned ? <><Users size={11} /> Team project</> : <><FolderGit2 size={11} /> Showcase</>}
            </span>
            {editable ? (
              <div className="absolute right-3 top-3 flex gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  aria-label={`Edit ${item.title}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow transition-colors hover:bg-brand hover:text-white ${focusRing}`}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.title}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow transition-colors hover:bg-red-500 hover:text-white ${focusRing}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              clickable && (
                <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow transition-colors group-hover:text-brand">
                  {detailPath ? <ArrowRight size={15} /> : <ArrowUpRight size={15} />}
                </span>
              )
            )}
          </div>

          <div className="flex flex-1 flex-col p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="min-w-0 font-bold leading-snug text-slate-900 transition-colors group-hover:text-brand-dark">{item.title}</h3>
              {owned && item.status && (
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-bold capitalize ${STATUS_TONE[item.status] || 'bg-slate-100 text-slate-600'}`}>
                  {item.status}
                </span>
              )}
            </div>
            {range && <p className="mt-0.5 text-xs text-slate-400">{range}</p>}
            {description && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-slate-500">{description}</p>}

            {tech.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {tech.slice(0, 6).map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[0.68rem] font-medium text-slate-600">{t}</span>
                ))}
                {tech.length > 6 && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[0.68rem] font-medium text-slate-400">+{tech.length - 6}</span>
                )}
              </div>
            )}

            {owned && (item.member_count || item.team_size) && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <Users size={12} /> {item.member_count || 1} / {item.team_size} team members
              </p>
            )}

            {links.length > 0 && (
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                {links.map((l) => (
                  <a
                    key={l.label}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${focusRing} ${
                      l.primary
                        ? 'bg-brand text-white hover:bg-brand-dark'
                        : 'border border-slate-200 text-slate-600 hover:border-brand/40 hover:text-brand-dark'
                    }`}
                  >
                    <l.icon size={12} /> {l.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </article>
      );
    })}
  </div>
);

/* ----------------------------- certifications ----------------------------- */

export const CertificationList = ({ items = [], editable, onEdit, onDelete }) => (
  <div className="grid gap-3 sm:grid-cols-2">
    {items.map((item) => (
      <div key={item.id} className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-gradient-to-br from-amber-50/60 to-white p-4">
        <OrgLogo
          name={item.issuing_organization}
          domain={item.issuer_domain}
          icon={Award}
          tone="from-amber-400 to-orange-500"
          className="h-11 w-11"
          rounded="rounded-xl"
          ring={false}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug text-slate-900">{item.name}</h3>
          <p className="text-sm text-slate-600">{item.issuing_organization}</p>
          <p className="text-xs text-slate-400">
            {item.issue_date ? `Issued ${formatMonthYear(item.issue_date)}` : ''}
            {item.expiry_date ? ` · Expires ${formatMonthYear(item.expiry_date)}` : item.issue_date ? ' · No expiry' : ''}
          </p>
          {item.credential_id && <p className="text-xs text-slate-400">ID: {item.credential_id}</p>}
          {item.credential_url && (
            <a
              href={item.credential_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-dark hover:underline"
            >
              <ExternalLink size={12} /> Show credential
            </a>
          )}
        </div>
        {editable && <ItemActions label={item.name} onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />}
      </div>
    ))}
  </div>
);

/* ----------------------------- skills ----------------------------- */

const LevelBars = ({ level, bar, className = 'w-16' }) => {
  const filled = LEVELS[level]?.index || 0;
  return (
    <span className={`flex shrink-0 items-center gap-0.5 ${className}`} role="img" aria-label={`${LEVELS[level]?.label || 'Unrated'} level`}>
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= filled ? bar : 'bg-slate-200'}`} />
      ))}
    </span>
  );
};

/* Skills grouped by category, strongest first. sharedIds marks overlap with the viewer. */
export const SkillsPanel = ({ items = [], editable, onRemove, sharedIds }) => {
  const groups = useMemo(() => {
    const map = new Map();
    [...items]
      .sort(
        (a, b) =>
          (LEVELS[b.proficiency]?.index || 0) - (LEVELS[a.proficiency]?.index || 0) ||
          (a.skill?.name || '').localeCompare(b.skill?.name || '')
      )
      .forEach((s) => {
        const key = categoryKey(s.skill);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(s);
      });
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  return (
    <div className="space-y-6">
      {groups.map(([key, list]) => {
        const cat = CATEGORIES[key];
        const Icon = cat.icon;
        return (
          <div key={key}>
            <div className="mb-2.5 flex items-center gap-2">
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${cat.tile}`}>
                <Icon size={14} />
              </span>
              <h3 className="text-sm font-bold text-slate-800">{cat.label}</h3>
              <span className="text-xs font-semibold text-slate-400">{list.length}</span>
              <span className="h-px flex-1 bg-slate-100" />
            </div>
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {list.map((s) => {
                const shared = sharedIds?.has(s.skill?.id);
                return (
                  <li
                    key={s.id}
                    className="group flex items-start gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-slate-50 md:items-center"
                  >
                    <SkillIcon
                      name={s.skill?.name}
                      className="h-8 w-8"
                      fallback={
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${cat.tile}`}>
                          <Icon size={15} />
                        </span>
                      }
                    />
                    <span className="min-w-0 flex-1">
                      {/* long names wrap on phones instead of being cut off */}
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 md:flex-nowrap">
                        <span className="break-words text-sm font-semibold text-slate-800 md:truncate">{s.skill?.name}</span>
                        {shared && (
                          <span
                            title="You have this skill too"
                            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[0.62rem] font-bold text-emerald-700 ring-1 ring-emerald-200"
                          >
                            <Check size={9} strokeWidth={3} /> Shared
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-slate-400">
                        {LEVELS[s.proficiency]?.label || 'Unrated'}
                        <LevelBars level={s.proficiency} bar={cat.bar} className="w-14 md:hidden" />
                      </span>
                    </span>
                    <span className="hidden shrink-0 md:block">
                      <LevelBars level={s.proficiency} bar={cat.bar} />
                    </span>
                    {editable && (
                      <button
                        type="button"
                        onClick={() => onRemove(s)}
                        aria-label={`Remove ${s.skill?.name}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
};

/* ----------------------------- links / interests ----------------------------- */

export const LinkList = ({ links }) => (
  <ul className="-mx-1 space-y-0.5">
    {links.map(({ href, label, icon: Icon }) => (
      <li key={label}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-slate-50 ${focusRing}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-colors group-hover:bg-brand group-hover:text-white">
            <Icon size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-800">{label}</span>
            <span className="block truncate text-xs text-slate-400">{hostOf(href)}</span>
          </span>
          <ArrowUpRight size={16} className="shrink-0 text-slate-300 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand" />
        </a>
      </li>
    ))}
  </ul>
);

export const InterestChips = ({ items = [] }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((i) => (
      <span
        key={i.id}
        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600"
      >
        {i.interest?.name}
      </span>
    ))}
  </div>
);

/* Key/value row used in "At a glance" cards */
export const FactRow = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3">
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
      <Icon size={15} />
    </span>
    <div className="min-w-0">
      <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-800">{children}</p>
    </div>
  </div>
);