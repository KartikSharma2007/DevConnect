import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { Plus, Pencil, ChevronRight, Link2, Mail, Phone } from 'lucide-react';
import { focusRing } from './ProfileSections';

/* ================================================================== */
/* Mobile layout for the own-profile and public-profile pages          */
/* (phones only: every piece here lives inside an `md:hidden` root)    */
/*                                                                     */
/*   cover + avatar + identity + actions + stats   (one compact card)  */
/*   sticky section chips with scroll-spy                              */
/*   flat sections, everything visible, nothing hidden behind taps     */
/* ================================================================== */

// Sections get an "m-" prefix so they never clash with the desktop section ids
const mid = (id) => `m-${id}`;

/* Small pill button used on the cover (back, share, public view) */
export const MobileCoverButton = ({ as: Tag = 'button', children, className = '', ...props }) => (
  <Tag
    {...props}
    className={`inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-black/25 px-3.5 text-[0.82rem] font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition active:bg-black/40 ${focusRing} ${className}`}
  >
    {children}
  </Tag>
);

/* ----------------------------- hero ----------------------------- */

const MobileHero = ({
  avatar, avatarAlt, onAvatarClick, statusDot,
  name, username, headline, headlineFallback,
  coverLeft, coverRight, meta, links = [], onEditLinks, actions, note, stats = [],
}) => {
  const Avatar = onAvatarClick ? 'button' : 'div';
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">
      {/* cover: slim, so the person (not the banner) is what you see first */}
      <div className="relative h-28 overflow-hidden bg-[#071a26]">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(360px 180px at 10% -20%, rgba(34,211,238,0.32), transparent 65%), radial-gradient(320px 200px at 100% 130%, rgba(99,102,241,0.40), transparent 65%), linear-gradient(120deg, #06121d 0%, #0b2a3a 55%, #0a4a58 100%)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_80%_10%,black_10%,transparent_70%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-brand via-indigo-400 to-brand opacity-90" />
        <div className="relative z-10 flex items-start justify-between gap-2 p-3">
          <div className="flex items-center gap-2">{coverLeft}</div>
          <div className="flex items-center gap-2">{coverRight}</div>
        </div>
      </div>

      <div className="px-4">
        {/* avatar overlaps the cover */}
        <div className="-mt-11 flex items-end">
          <div className="relative shrink-0">
            <Avatar
              {...(onAvatarClick ? { type: 'button', onClick: onAvatarClick, 'aria-label': `View ${name}'s photo` } : {})}
              className={`relative block h-[5.5rem] w-[5.5rem] rounded-full ${onAvatarClick ? focusRing : ''}`}
            >
              <span aria-hidden className="absolute -inset-1 rounded-full bg-gradient-to-br from-brand via-sky-400 to-indigo-500" />
              <img
                src={avatar}
                alt={avatarAlt}
                className="relative h-full w-full rounded-full bg-white object-cover ring-[3px] ring-white"
              />
            </Avatar>
            {statusDot && (
              <span
                className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-[3px] border-white bg-emerald-500"
                title={statusDot}
                role="img"
                aria-label={statusDot}
              />
            )}
          </div>
        </div>

        {/* identity */}
        <h1 className="mt-3 break-words text-[1.4rem] font-extrabold leading-tight tracking-tight text-slate-900">{name}</h1>
        {username && <p className="mt-0.5 text-sm font-medium text-slate-400">@{username}</p>}
        {headline ? (
          <p className="mt-2 text-[0.95rem] leading-snug text-slate-600">{headline}</p>
        ) : (
          headlineFallback
        )}

        {meta && <div className="mt-3 flex flex-wrap items-center gap-1.5">{meta}</div>}

        {/* links as icon buttons: one tap, no card needed */}
        {(links.length > 0 || onEditLinks) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {links.map(({ href, label, icon: Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className={`flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition active:bg-slate-100 ${focusRing}`}
              >
                <Icon size={18} />
              </a>
            ))}
            {onEditLinks && (
              links.length > 0 ? (
                <button
                  type="button"
                  onClick={onEditLinks}
                  aria-label="Edit links"
                  className={`flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 transition active:bg-slate-100 ${focusRing}`}
                >
                  <Pencil size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onEditLinks}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-3.5 text-[0.82rem] font-semibold text-slate-500 transition active:bg-slate-100 ${focusRing}`}
                >
                  <Link2 size={15} /> Add links
                </button>
              )
            )}
          </div>
        )}

        {note}

        {actions && <div className="mt-4 flex items-center gap-2">{actions}</div>}
      </div>

      {stats.length > 0 && (
        <div
          className="mt-4 grid divide-x divide-slate-100 border-t border-slate-100"
          style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
        >
          {stats.map(([label, value, to]) => (
            <Link
              key={label}
              to={to}
              className="block min-w-0 px-1 py-3 text-center transition-colors active:bg-slate-50"
            >
              <p className="text-lg font-extrabold leading-none tracking-tight text-slate-900">{value}</p>
              <p className="mt-1 truncate text-[0.72rem] font-medium text-slate-500">{label}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};

/* ----------------------------- section chips ----------------------------- */

export const MobileSectionNav = ({ items }) => {
  const [active, setActive] = useState(items[0]?.id);
  const navRef = useRef(null);
  const reduce = useReducedMotion();
  const key = items.map((i) => i.id).join('|');

  // scroll-spy: the section nearest the top of the screen is the active one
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
      { rootMargin: '-120px 0px -55% 0px', threshold: 0 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // keep the active chip centred in the strip
  useEffect(() => {
    const nav = navRef.current;
    const chip = nav?.querySelector(`[data-id="${active}"]`);
    if (!nav || !chip) return;
    nav.scrollTo({
      left: chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2,
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [active, reduce]);

  if (items.length < 2) return null;

  const go = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setActive(id);
  };

  return (
    <nav
      aria-label="Profile sections"
      className="sticky top-14 z-30 -mx-4 border-b border-slate-200/70 bg-white/90 backdrop-blur-md"
    >
      <div
        ref={navRef}
        className="relative flex gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const on = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-id={item.id}
              onClick={() => go(item.id)}
              aria-current={on ? 'true' : undefined}
              className={`inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[0.85rem] font-semibold transition-colors ${focusRing} ${
                on ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 active:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

/* ----------------------------- section card ----------------------------- */

export const MobileSection = ({ id, icon: Icon, title, count, onAdd, addLabel = 'Add', onEdit, children }) => (
  <section id={id ? mid(id) : undefined} className="scroll-mt-[7.5rem] rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
    <header className="mb-3.5 flex items-center gap-2.5">
      {Icon && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-dark">
          <Icon size={16} />
        </span>
      )}
      <h2 className="flex min-w-0 flex-1 items-center gap-2 text-[1.02rem] font-bold tracking-tight text-slate-900">
        <span className="truncate">{title}</span>
        {typeof count === 'number' && count > 0 && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">{count}</span>
        )}
      </h2>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`${addLabel} ${title}`}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition active:bg-brand-light active:text-brand-dark ${focusRing}`}
        >
          <Plus size={18} />
        </button>
      )}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title}`}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition active:bg-brand-light active:text-brand-dark ${focusRing}`}
        >
          <Pencil size={16} />
        </button>
      )}
    </header>
    {children}
  </section>
);

/* Bio: first few lines, with a toggle when it is long */
export const MobileBio = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  const long = (text || '').length > 220 || (text || '').split('\n').length > 4;
  return (
    <div>
      <p className={`whitespace-pre-line text-[0.95rem] leading-relaxed text-slate-600 ${long && !expanded ? 'line-clamp-4' : ''}`}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={`mt-2 min-h-10 rounded-lg text-sm font-semibold text-brand-dark ${focusRing}`}
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
};

/* Connections as a swipeable row of faces instead of a long list */
export const MobileConnectionStrip = ({ items = [] }) => (
  <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {items.map((c) => {
      const label = c.full_name || c.username || '';
      return (
        <Link
          key={c.id}
          to={`/developers/${c.username}`}
          className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 text-center"
        >
          {c.avatar ? (
            <img src={c.avatar} alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-white" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-lg font-bold text-brand-dark">
              {(label || '?').charAt(0).toUpperCase()}
            </span>
          )}
          <span className="w-full truncate text-xs font-medium text-slate-700">{label.split(' ')[0]}</span>
        </Link>
      );
    })}
  </div>
);

/* One-line contact rows (email / phone) */
export const MobileContactRows = ({ email, phone }) => (
  <div className="-mx-1 space-y-0.5">
    {email && (
      <a href={`mailto:${email}`} className={`flex min-h-12 items-center gap-3 rounded-xl p-1 text-sm text-slate-700 active:bg-slate-50 ${focusRing}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Mail size={16} /></span>
        <span className="min-w-0 flex-1 truncate">{email}</span>
      </a>
    )}
    {phone && (
      <a href={`tel:${phone}`} className={`flex min-h-12 items-center gap-3 rounded-xl p-1 text-sm text-slate-700 active:bg-slate-50 ${focusRing}`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Phone size={16} /></span>
        <span className="min-w-0 flex-1 truncate">{phone}</span>
      </a>
    )}
  </div>
);

/* ----------------------------- profile strength ----------------------------- */

/* Compact card: ring + level, and the next few things worth adding */
export const MobileStrengthCard = ({ value = 0, level, missing = [], onStep }) => {
  if (!missing.length) return null;
  const r = 23;
  const c = 2 * Math.PI * r;
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] p-4 text-white shadow-lg2">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,rgba(8,166,184,0.5),transparent)]" />
      <div className="relative flex items-center gap-3.5">
        <div className="relative h-14 w-14 shrink-0">
          <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90" aria-hidden>
            <defs>
              <linearGradient id="mpfRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#818cf8" />
              </linearGradient>
            </defs>
            <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="5" />
            <circle
              cx="28" cy="28" r={r} fill="none" stroke="url(#mpfRing)" strokeWidth="5" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)}
              style={{ transition: 'stroke-dashoffset 0.8s ease' }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[0.8rem] font-extrabold">{value}%</span>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-300">Profile strength</p>
          <p className="text-xl font-extrabold leading-tight tracking-tight text-cyan-200">{level}</p>
        </div>
      </div>

      <ul className="relative mt-3.5 space-y-1.5">
        {missing.slice(0, 3).map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => onStep(item.key)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-white/[0.07] px-3 text-left text-sm active:bg-white/15"
            >
              <span className="shrink-0 rounded-full bg-cyan-400/20 px-2 py-0.5 text-xs font-bold text-cyan-200">+{item.points}%</span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <ChevronRight size={16} className="shrink-0 text-slate-400" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

/* ----------------------------- page shell ----------------------------- */

/*
  hero:      props for MobileHero
  afterHero: optional node shown right under the hero (strength card, skill match, join prompt)
  sections:  [{ id, label, title, icon, count, onAdd, addLabel, onEdit, children, nav = true }]
  extras:    optional node shown after the sections
*/
export const MobileProfile = ({ hero, afterHero, sections = [], extras }) => {
  const navItems = sections.filter((s) => s.nav !== false).map((s) => ({ id: mid(s.id), label: s.label || s.title }));
  return (
    <div className="space-y-4 md:hidden">
      <MobileHero {...hero} />
      {afterHero}
      <MobileSectionNav items={navItems} />
      {sections.map((s) => (
        <MobileSection key={s.id} id={s.id} icon={s.icon} title={s.title} count={s.count} onAdd={s.onAdd} addLabel={s.addLabel} onEdit={s.onEdit}>
          {s.children}
        </MobileSection>
      ))}
      {extras}
    </div>
  );
};