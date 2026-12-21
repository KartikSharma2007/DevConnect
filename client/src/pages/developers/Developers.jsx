import { useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  MessageCircle,
  UserPlus,
  Check,
  X,
  SlidersHorizontal,
  LayoutGrid,
  Rows3,
  ArrowDownWideNarrow,
  Users,
  Wifi,
  RotateCcw,
  ChevronRight,
  CalendarCheck,
  BadgeCheck,
  CodeXml,
} from 'lucide-react';
import { searchDevelopers } from '../../store/slices/searchSlice';
import { fetchProfile } from '../../store/slices/profileSlice';
import { sendConnectionRequest } from '../../store/slices/connectionSlice';
import { startConversation } from '../../store/slices/chatSlice';
import { addToast } from '../../components/Toast';
import axiosInstance from '../../utils/axios';

/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 12;

const ROLES = [
  ['frontend', 'Frontend'],
  ['backend', 'Backend'],
  ['fullstack', 'Full stack'],
  ['devops', 'DevOps'],
  ['ai', 'AI / ML'],
  ['mobile', 'Mobile'],
  ['uiux', 'UI / UX'],
  ['student', 'Student'],
  ['professional', 'Professional'],
  ['other', 'Other'],
];

const LEVELS = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['expert', 'Expert'],
];

const AVAILABILITY = [
  ['looking_for_teammates', 'Looking for teammates'],
  ['looking_for_projects', 'Looking for projects'],
  ['open_to_networking', 'Open to networking'],
  ['looking_for_internship', 'Looking for internship'],
  ['looking_for_job', 'Looking for job'],
  ['open_source_contributor', 'Open-source contributor'],
  ['freelance_collaboration', 'Freelance collaboration'],
  ['not_looking', 'Not currently looking'],
];

const SORTS = [
  ['match', 'Best match'],
  ['online', 'Online first'],
  ['name', 'Name A to Z'],
];

const labelize = (value = '') => value.replace(/_/g, ' ');
const labelFor = (list, value) => list.find(([v]) => v === value)?.[1] || labelize(value);
const skillName = (s) => s?.skill?.name || s?.name || '';
const skillId = (s) => s?.skill?.id || s?.id;
const fullName = (d) => {
  const u = d.user || {};
  return `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || '';
};

const emptyFilters = { role: '', level: '', availability: '', onlineOnly: false, skills: [] };

// Phones (< 640px) get their own layout; tablet and desktop keep the original one.
const PHONE_QUERY = '(max-width: 639px)';
const subscribePhone = (callback) => {
  const mql = window.matchMedia(PHONE_QUERY);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
};
const useIsPhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);

// Quick filters shown as one-tap chips on phones
const QUICK_ROLES = ['frontend', 'backend', 'fullstack', 'devops', 'ai', 'mobile'];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const Developers = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { developers, loading } = useSelector((state) => state.search);
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const { profile: currentUserProfile } = useSelector((state) => state.profile);
  const currentUserId = user?.id;

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState('match');
  const [view, setView] = useState('grid');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState({}); // userId -> isOnline
  const isPhone = useIsPhone();

  useEffect(() => {
    setQuery(new URLSearchParams(location.search).get('search') || '');
  }, [location.search]);

  // Load the current user's profile (for skill-match percentages)
  useEffect(() => {
    if (isAuthenticated && !currentUserProfile) dispatch(fetchProfile());
  }, [dispatch, isAuthenticated, currentUserProfile]);

  // Load developers once; search and filters run instantly on the client
  useEffect(() => {
    dispatch(searchDevelopers({ q: '', page_size: 100 }));
  }, [dispatch]);

  const others = useMemo(
    () => (developers || []).filter((d) => !currentUserId || d.user?.id !== currentUserId),
    [developers, currentUserId]
  );

  // Online status for everyone loaded (one bulk request)
  useEffect(() => {
    const ids = others.map((d) => d.user?.id).filter(Boolean);
    if (ids.length === 0) return;
    axiosInstance
      .post('/users/profile/online/bulk/', { user_ids: ids })
      .then((res) => setOnlineStatus(res.data || {}))
      .catch(() => setOnlineStatus({}));
  }, [others]);

  // /me/profile doesn't include skills, so read them from our own entry in the developer list
  const mySkillIds = useMemo(() => {
    const mine = (developers || []).find((d) => d.user?.id === currentUserId);
    const mySkills = mine?.skills || currentUserProfile?.skills || currentUserProfile?.user_skills || [];
    return mySkills.map(skillId).filter(Boolean);
  }, [developers, currentUserId, currentUserProfile]);

  const matchFor = (developer) => {
    if (mySkillIds.length === 0) return { score: 0, shared: new Set() };
    const theirs = (developer.skills || []).map(skillId).filter(Boolean);
    const shared = mySkillIds.filter((id) => theirs.includes(id));
    return { score: Math.round((shared.length / mySkillIds.length) * 100), shared: new Set(shared) };
  };

  // Skill facet: most common skills among loaded developers
  const skillFacet = useMemo(() => {
    const map = new Map();
    others.forEach((d) =>
      (d.skills || []).forEach((s) => {
        const id = skillId(s);
        const name = skillName(s);
        if (!id || !name) return;
        const entry = map.get(id) || { id, name, count: 0 };
        entry.count += 1;
        map.set(id, entry);
      })
    );
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 18);
  }, [others]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = others
      .filter((d) => !filters.role || d.role === filters.role)
      .filter((d) => !filters.level || d.experience_level === filters.level)
      .filter((d) => !filters.availability || d.availability === filters.availability)
      .filter((d) => !filters.onlineOnly || onlineStatus[d.user?.id])
      .filter((d) => filters.skills.every((id) => (d.skills || []).some((s) => skillId(s) === id)))
      .filter((d) => {
        if (!q) return true;
        const haystack = [d.user?.username, fullName(d), d.headline, d.bio, d.role, d.location, ...(d.skills || []).map(skillName)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .map((d) => ({ d, match: matchFor(d) }));

    list.sort((a, b) => {
      if (sort === 'name') return fullName(a.d).localeCompare(fullName(b.d));
      const onlineDiff = Number(!!onlineStatus[b.d.user?.id]) - Number(!!onlineStatus[a.d.user?.id]);
      if (sort === 'online') return onlineDiff || b.match.score - a.match.score;
      return b.match.score - a.match.score || onlineDiff;
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [others, query, filters, sort, onlineStatus, mySkillIds]);

  const onlineCount = others.filter((d) => onlineStatus[d.user?.id]).length;
  const activeCount =
    (filters.role ? 1 : 0) + (filters.level ? 1 : 0) + (filters.availability ? 1 : 0) + (filters.onlineOnly ? 1 : 0) + filters.skills.length;

  const setFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setLimit(PAGE_SIZE);
  };
  const toggleSkill = (id) =>
    setFilter({ skills: filters.skills.includes(id) ? filters.skills.filter((s) => s !== id) : [...filters.skills, id] });
  const resetAll = () => {
    setFilters(emptyFilters);
    setQuery('');
    setLimit(PAGE_SIZE);
  };

  const shown = results.slice(0, limit);
  const showSkeleton = loading && others.length === 0;

  const panelProps = { filters, setFilter, skillFacet, toggleSkill, onlineCount, resetAll, activeCount };

  return (
    <div className="dc-fresh mx-auto w-full max-w-content px-4 pb-10 sm:px-6 md:px-8">
      {isPhone ? (
        <MobileHeader
          query={query}
          onQuery={(v) => { setQuery(v); setLimit(PAGE_SIZE); }}
          total={others.length}
          onlineCount={onlineCount}
          filters={filters}
          setFilter={setFilter}
          activeCount={activeCount}
          onOpenFilters={() => setSheetOpen(true)}
        />
      ) : (
        <Header query={query} onQuery={(v) => { setQuery(v); setLimit(PAGE_SIZE); }} total={others.length} onlineCount={onlineCount} />
      )}

      <div className="mt-4 grid gap-8 sm:mt-6 lg:grid-cols-[272px_1fr]">
        {/* Desktop filters */}
        <aside className="hidden lg:block">
          <div className="sticky top-[92px] max-h-[calc(100vh-110px)] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 scrollbar-thin">
            <FilterPanel {...panelProps} />
          </div>
        </aside>

        <section className="min-w-0">
          {isPhone ? (
            <MobileResultsBar count={results.length} sort={sort} setSort={setSort} activeCount={activeCount} onReset={resetAll} noSkills={mySkillIds.length === 0 && isAuthenticated} />
          ) : (
            <>
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <p className="w-full text-sm text-slate-500 sm:mr-auto sm:w-auto">
              <span className="font-bold text-slate-900">{results.length}</span> {results.length === 1 ? 'developer' : 'developers'}
              {mySkillIds.length === 0 && isAuthenticated && <span className="hidden sm:inline"> · add skills to your profile to see match percentages</span>}
            </p>

            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 sm:flex-none lg:hidden"
            >
              <SlidersHorizontal size={16} /> Filters
              {activeCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] text-white">{activeCount}</span>}
            </button>

            <label className="relative inline-flex flex-1 items-center sm:flex-none">
              <ArrowDownWideNarrow size={16} className="pointer-events-none absolute left-3 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort developers"
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm font-semibold text-slate-700 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
              >
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>

            <div className="hidden rounded-xl border border-slate-200 bg-white p-1 sm:flex" role="group" aria-label="Layout">
              {[['grid', LayoutGrid, 'Grid view'], ['list', Rows3, 'List view']].map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  aria-label={label}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${view === v ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
          </div>

          {/* Active filters */}
          {activeCount > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {filters.role && <Chip onRemove={() => setFilter({ role: '' })}>{labelFor(ROLES, filters.role)}</Chip>}
              {filters.level && <Chip onRemove={() => setFilter({ level: '' })}>{labelFor(LEVELS, filters.level)}</Chip>}
              {filters.availability && <Chip onRemove={() => setFilter({ availability: '' })}>{labelFor(AVAILABILITY, filters.availability)}</Chip>}
              {filters.onlineOnly && <Chip onRemove={() => setFilter({ onlineOnly: false })}>Online now</Chip>}
              {filters.skills.map((id) => (
                <Chip key={id} onRemove={() => toggleSkill(id)}>#{(skillFacet.find((s) => s.id === id)?.name || 'skill').toLowerCase()}</Chip>
              ))}
              <button type="button" onClick={resetAll} className="text-sm font-semibold text-brand-dark hover:underline">Clear all</button>
            </div>
          )}

            </>
          )}

          {/* Results */}
          <div className="mt-5">
            {showSkeleton ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5">
                {Array.from({ length: isPhone ? 4 : 6 }).map((_, i) => <SkeletonCard key={i} />)}
              </div>
            ) : results.length === 0 ? (
              <EmptyState hasFilters={activeCount > 0 || query.trim() !== ''} onReset={resetAll} />
            ) : (
              <>
                <div className={view === 'grid' || isPhone ? 'grid grid-cols-1 items-stretch gap-3.5 sm:grid-cols-2 sm:gap-5' : 'grid grid-cols-1 gap-4'}>
                  {shown.map(({ d, match }, i) => (
                    <DeveloperCard
                      key={d.id}
                      profile={d}
                      match={match}
                      mySkillIds={mySkillIds}
                      isOnline={!!onlineStatus[d.user?.id]}
                      layout={isPhone ? 'grid' : view}
                      index={i}
                    />
                  ))}
                </div>
                {results.length > limit && (
                  <div className="mt-8 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLimit((l) => l + PAGE_SIZE)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-brand hover:text-brand-dark sm:w-auto"
                    >
                      Show {Math.min(PAGE_SIZE, results.length - limit)} more
                    </button>
                    <p className="text-xs text-slate-400">Showing {limit} of {results.length}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Mobile filter sheet (portal so it sits above the bottom tab bar) */}
      {createPortal(
      <AnimatePresence>
        {sheetOpen && (
          <div className="dc-fresh fixed inset-0 z-[95] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <motion.button type="button" aria-label="Close filters" className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheetOpen(false)} />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white"
            >
              <div className="flex items-center justify-between px-5 pb-2 pt-4">
                <h2 className="text-lg font-bold text-slate-900">Filters</h2>
                <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 pb-4"><FilterPanel {...panelProps} hideTitle /></div>
              <div className="flex gap-3 border-t border-slate-100 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {activeCount > 0 && (
                  <button type="button" onClick={resetAll} className="h-12 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 sm:hidden">Reset</button>
                )}
                <button type="button" onClick={() => setSheetOpen(false)} className="h-12 w-full flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white">
                  Show {results.length} {results.length === 1 ? 'developer' : 'developers'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Phone-only layout                                                   */
/* ------------------------------------------------------------------ */

const noScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

const MobileHeader = ({ query, onQuery, total, onlineCount, filters, setFilter, activeCount, onOpenFilters }) => {
  const quick = [
    { key: 'online', label: 'Online now', on: filters.onlineOnly, toggle: () => setFilter({ onlineOnly: !filters.onlineOnly }), dot: true },
    { key: 'teammates', label: 'Open to teaming up', on: filters.availability === 'looking_for_teammates', toggle: () => setFilter({ availability: filters.availability === 'looking_for_teammates' ? '' : 'looking_for_teammates' }) },
    ...QUICK_ROLES.map((r) => ({ key: r, label: labelFor(ROLES, r), on: filters.role === r, toggle: () => setFilter({ role: filters.role === r ? '' : r }) })),
  ];

  return (
    <section>
      <div className="flex items-end justify-between gap-3 pb-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Developers</h1>
          <p className="mt-0.5 text-sm text-slate-500">Find people to build with</p>
        </div>
        <span className="mb-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> {onlineCount} online
        </span>
      </div>

      {/* Sticky search + filters, stays under the top bar while scrolling */}
      <div className="sticky top-14 z-30 -mx-4 border-b border-slate-200/70 bg-white/90 px-4 pb-2.5 pt-2.5 backdrop-blur-xl">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={`Search ${total} developers`}
              aria-label="Search developers"
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
            />
          </div>
          <button
            type="button"
            onClick={onOpenFilters}
            aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : 'Filters'}
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 active:bg-slate-100"
          >
            <SlidersHorizontal size={19} />
            {activeCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{activeCount}</span>
            )}
          </button>
        </div>

        <div className={`-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 ${noScrollbar}`}>
          {quick.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={c.on}
              onClick={c.toggle}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                c.on ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600 active:bg-slate-100'
              }`}
            >
              {c.dot && <span className={`h-2 w-2 rounded-full ${c.on ? 'bg-white' : 'bg-emerald-500'}`} />}
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

const MobileResultsBar = ({ count, sort, setSort, activeCount, onReset, noSkills }) => (
  <div>
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-slate-500">
        <span className="font-bold text-slate-900">{count}</span> {count === 1 ? 'developer' : 'developers'}
      </p>
      <label className="relative inline-flex items-center">
        <ArrowDownWideNarrow size={15} className="pointer-events-none absolute left-0 text-slate-400" />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort developers"
          className="appearance-none border-0 bg-transparent py-1 pl-6 pr-1 text-sm font-semibold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
    </div>
    {activeCount > 0 && (
      <button type="button" onClick={onReset} className="mt-1 text-sm font-semibold text-brand-dark">Clear all filters</button>
    )}
    {noSkills && activeCount === 0 && (
      <p className="mt-2 rounded-xl bg-brand-light px-3 py-2 text-xs text-brand-dark">Add skills to your profile to see how well each developer matches you.</p>
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

const Header = ({ query, onQuery, total, onlineCount }) => (
  <section className="relative isolate overflow-hidden rounded-[28px] border border-slate-200 bg-white px-5 py-8 sm:px-10 sm:py-11">
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.16)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.16)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_70%_100%_at_85%_0%,#000_20%,transparent_100%)]" />
      <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-[90px]" />
      <div className="absolute -bottom-24 left-1/4 h-60 w-60 rounded-full bg-amber-300/30 blur-[90px]" />
    </div>

    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-slate-600"><Users size={13} className="text-brand" /> {total} developers</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-slate-600"><span className="h-2 w-2 rounded-full bg-emerald-500" /> {onlineCount} online now</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-900 sm:text-4xl sm:leading-[1.1]">Find your next teammate</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600 sm:text-base">Search by name, skill or technology, then connect and start a conversation.</p>
      </div>

      <div className="relative w-full lg:max-w-md">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Try “react”, “django” or a name"
          aria-label="Search developers"
          className="h-14 w-full rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-[15px] text-slate-900 shadow-card placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
        />
      </div>
    </div>
  </section>
);

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

const Chip = ({ children, onRemove }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light py-1 pl-3 pr-1.5 text-xs font-semibold text-brand-dark">
    {children}
    <button type="button" onClick={onRemove} aria-label="Remove filter" className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white/70"><X size={12} /></button>
  </span>
);

const FilterGroup = ({ title, children }) => (
  <div className="border-t border-slate-100 pt-5 first:border-0 first:pt-0">
    <h3 className="mb-3 text-sm font-bold text-slate-900">{title}</h3>
    {children}
  </div>
);

const Pill = ({ active, onClick, children }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
      active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
    }`}
  >
    {children}
  </button>
);

const FilterPanel = ({ filters, setFilter, skillFacet, toggleSkill, onlineCount, resetAll, activeCount, hideTitle }) => (
  <div className="space-y-5">
    {!hideTitle && (
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">Filters</h2>
        {activeCount > 0 && (
          <button type="button" onClick={resetAll} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-dark hover:underline"><RotateCcw size={12} /> Reset</button>
        )}
      </div>
    )}

    <FilterGroup title="Status">
      <button
        type="button"
        role="switch"
        aria-checked={filters.onlineOnly}
        onClick={() => setFilter({ onlineOnly: !filters.onlineOnly })}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 text-left transition-colors hover:border-slate-300"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-slate-700"><Wifi size={15} className="text-emerald-500" /> Online now <span className="text-xs text-slate-400">({onlineCount})</span></span>
        <span className={`relative h-6 w-10 rounded-full transition-colors ${filters.onlineOnly ? 'bg-brand' : 'bg-slate-300'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${filters.onlineOnly ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
      </button>
    </FilterGroup>

    <FilterGroup title="Availability">
      <div className="flex flex-wrap gap-2">
        {AVAILABILITY.map(([v, l]) => <Pill key={v} active={filters.availability === v} onClick={() => setFilter({ availability: filters.availability === v ? '' : v })}>{l}</Pill>)}
      </div>
    </FilterGroup>

    <FilterGroup title="Role">
      <div className="flex flex-wrap gap-2">
        {ROLES.map(([v, l]) => <Pill key={v} active={filters.role === v} onClick={() => setFilter({ role: filters.role === v ? '' : v })}>{l}</Pill>)}
      </div>
    </FilterGroup>

    <FilterGroup title="Experience">
      <div className="flex flex-wrap gap-2">
        {LEVELS.map(([v, l]) => <Pill key={v} active={filters.level === v} onClick={() => setFilter({ level: filters.level === v ? '' : v })}>{l}</Pill>)}
      </div>
    </FilterGroup>

    {skillFacet.length > 0 && (
      <FilterGroup title="Skills">
        <p className="-mt-1 mb-3 text-xs text-slate-400">Developers must have every skill you pick.</p>
        <div className="flex flex-wrap gap-2">
          {skillFacet.map((s) => {
            const on = filters.skills.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSkill(s.id)}
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${on ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                #{s.name.toLowerCase().replace(/\s+/g, '')} <span className={on ? 'text-white/70' : 'text-slate-400'}>{s.count}</span>
              </button>
            );
          })}
        </div>
      </FilterGroup>
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

// Reads "9 years of backend development" style phrases from a headline / bio
const yearsFromText = (text = '') => {
  const m = String(text).match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i);
  return m ? Number(m[1]) : null;
};

// Small progress ring inside the "xx% match" pill
const MiniRing = ({ value }) => {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 36 36" className="h-7 w-7 shrink-0 -rotate-90" aria-hidden>
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="5" className="stroke-brand/20" />
      <circle cx="18" cy="18" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-brand-dark" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
    </svg>
  );
};

const HUES = ['from-brand to-brand-dark', 'from-amber-400 to-orange-500', 'from-indigo-400 to-violet-600', 'from-emerald-400 to-teal-600', 'from-rose-400 to-pink-600', 'from-sky-400 to-blue-600'];

const Avatar = ({ src, name, seed = 0, size = 'h-14 w-14', text = 'text-lg', ring = false }) => {
  const [failed, setFailed] = useState(false);
  const ringCls = ring ? 'ring-4 ring-white shadow-md' : 'ring-2 ring-white';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'D';
  if (src && !failed) {
    return <img src={src} alt="" onError={() => setFailed(true)} className={`${size} rounded-full object-cover ${ringCls}`} />;
  }
  return (
    <span className={`flex ${size} items-center justify-center rounded-full bg-gradient-to-br ${HUES[seed % HUES.length]} ${text} font-bold text-white ${ringCls}`}>
      {initials}
    </span>
  );
};

const SkeletonCard = () => (
  <div className="animate-pulse overflow-hidden rounded-[26px] border border-slate-200 bg-white">
    <div className="flex items-center gap-3 bg-slate-100 px-4 pb-8 pt-4">
      <div className="h-16 w-16 rounded-full bg-slate-300" />
      <div className="flex-1 space-y-2"><div className="h-4 w-2/3 rounded bg-slate-200" /><div className="h-3.5 w-1/2 rounded bg-slate-200" /></div>
    </div>
    <div className="-mt-5 rounded-t-3xl bg-white px-4 pb-4 pt-4">
      <div className="h-4 w-3/4 rounded bg-slate-100" />
      <div className="mt-3 h-12 rounded-2xl bg-slate-100" />
      <div className="mt-3 flex gap-2"><div className="h-7 w-16 rounded-full bg-slate-100" /><div className="h-7 w-16 rounded-full bg-slate-100" /><div className="h-7 w-20 rounded-full bg-slate-100" /></div>
      <div className="mt-4 grid grid-cols-2 gap-2.5"><div className="h-11 rounded-full bg-slate-200" /><div className="h-11 rounded-full bg-slate-100" /></div>
    </div>
  </div>
);

const EmptyState = ({ hasFilters, onReset }) => (
  <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand-dark"><Search size={24} /></span>
    <h3 className="mt-5 text-lg font-bold text-slate-900">{hasFilters ? 'No developers match these filters' : 'No developers yet'}</h3>
    <p className="mt-1.5 max-w-sm text-sm text-slate-500">
      {hasFilters ? 'Remove a filter or search for a different skill to see more people.' : 'Check back soon, or invite a friend to join DevConnect.'}
    </p>
    {hasFilters && (
      <button type="button" onClick={onReset} className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">Clear filters</button>
    )}
  </div>
);

/* One card design for phone, tablet and desktop (grid and list). */
const DeveloperCard = ({ profile, match, mySkillIds, isOnline, layout = 'grid', index }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const [connectStatus, setConnectStatus] = useState('idle'); // idle | sending | sent | error
  const [messaging, setMessaging] = useState(false);

  const developerUser = profile.user || {};
  const { username, id: userId } = developerUser;
  const name = fullName(profile);
  const skills = profile.skills || [];
  const sortedSkills = [...skills].sort((a, b) => Number(match.shared.has(skillId(b))) - Number(match.shared.has(skillId(a))));
  const topMatch = match.score >= 60 && mySkillIds.length > 0;
  const isList = layout === 'list';

  const handleConnect = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (!userId || connectStatus === 'sending' || connectStatus === 'sent') return;
    setConnectStatus('sending');
    const result = await dispatch(sendConnectionRequest(userId));
    if (sendConnectionRequest.fulfilled.match(result)) {
      setConnectStatus('sent');
      return;
    }
    const payload = result.payload || {};
    const msg = String(payload.error || payload.detail || payload.message || 'Could not send request');
    if (msg.toLowerCase().includes('already exists')) {
      setConnectStatus('sent');
    } else {
      setConnectStatus('error');
      addToast({ verb: 'system', description: msg });
    }
  };

  const handleMessage = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (!userId || messaging) return;
    setMessaging(true);
    const result = await dispatch(startConversation(userId));
    setMessaging(false);
    if (startConversation.fulfilled.match(result)) {
      navigate(`/messages/${result.payload.id}`);
    } else {
      const payload = result.payload || {};
      addToast({ verb: 'system', description: payload.error || payload.detail || payload.message || 'Could not open the conversation' });
    }
  };

  const connectLabel =
    connectStatus === 'sending' ? 'Sending…' : connectStatus === 'sent' ? 'Requested' : connectStatus === 'error' ? 'Retry' : 'Connect';

  const blurb = profile.headline || profile.bio;
  const years = yearsFromText(profile.headline) ?? yearsFromText(profile.bio);
  const roleLabel = profile.role ? labelFor(ROLES, profile.role) : 'Developer';
  const roleTitle = profile.role && !/developer|engineer|designer|student|professional/i.test(roleLabel) ? `${roleLabel} Developer` : roleLabel;

  const facts = [
    years != null && { key: 'years', icon: CalendarCheck, text: `${years} ${years === 1 ? 'yr' : 'yrs'} experience`, short: `${years} ${years === 1 ? 'yr' : 'yrs'} exp.`, hint: `${years} years of experience` },
    profile.location && { key: 'loc', icon: MapPin, text: profile.location },
    profile.experience_level && { key: 'lvl', icon: BadgeCheck, text: labelFor(LEVELS, profile.experience_level) },
  ].filter(Boolean);

  const maxSkills = isList ? 6 : 4;
  const visibleSkills = sortedSkills.slice(0, maxSkills);
  const extraSkills = skills.length - visibleSkills.length;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.04 }}
      className={`dc-dev-card group relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border bg-white shadow-[0_10px_28px_-14px_rgba(8,127,143,0.35)] transition-[border-color,box-shadow] duration-200 hover:border-brand/60 hover:shadow-[0_16px_34px_-14px_rgba(8,127,143,0.45)] ${
        topMatch ? 'border-brand/50' : 'border-slate-200'
      } ${isList ? 'md:flex-row' : ''}`}
    >
      {/* Whole card opens the profile; real controls sit above it */}
      <Link to={`/developers/${username}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0 z-0" />

      {/* Header: avatar, name, role, View */}
      <div className={`dc-dev-banner pointer-events-none relative px-4 pb-8 pt-4 ${isList ? 'md:flex md:w-[300px] lg:w-[340px] md:shrink-0 md:items-center md:pb-4 md:pt-4' : ''}`}>
        <div className={`relative flex items-center gap-3 ${isList ? 'md:w-full' : ''}`}>
          <div className="dc-dev-avatar relative shrink-0">
            <Avatar src={profile.avatar} name={name} seed={userId || index} size="h-14 w-14 sm:h-16 sm:w-16" text="text-xl sm:text-2xl" ring />
            {isOnline && <span aria-label="Online" className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-[3px] border-white bg-emerald-500" />}
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="dc-dev-name line-clamp-2 text-[15px] font-extrabold leading-tight tracking-tight text-slate-900 [overflow-wrap:anywhere] sm:text-[16px]">{name}</h3>
            <p className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-snug text-slate-600 [overflow-wrap:anywhere]">{roleTitle}</p>
          </div>

          <Link
            to={`/developers/${username}`}
            aria-label={`View ${name}'s profile`}
            className="dc-dev-view pointer-events-auto relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center gap-0.5 rounded-full bg-white/90 text-[13px] font-semibold text-slate-800 shadow-sm transition-colors hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:w-auto sm:pl-3.5 sm:pr-2.5"
          >
            <span className="hidden sm:inline">View</span>
            <ChevronRight size={16} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Body overlaps the banner */}
      <div className={`pointer-events-none relative -mt-5 flex min-w-0 flex-1 flex-col rounded-t-3xl bg-white px-4 pb-4 pt-4 ${isList ? 'md:mt-0 md:rounded-none md:pt-4' : ''}`}>
        {facts.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] font-semibold text-slate-800">
            {facts.map(({ key, icon: Icon, text, short, hint }) => (
              <span key={key} title={hint} className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                <Icon size={16} className="shrink-0 text-brand-dark" aria-hidden />
                {short ? (
                  <>
                    <span className="truncate sm:hidden">{short}</span>
                    <span className="hidden truncate sm:inline">{text}</span>
                  </>
                ) : (
                  <span className="truncate">{text}</span>
                )}
              </span>
            ))}
          </div>
        )}

        {blurb && (
          <div className={`flex items-start gap-2.5 rounded-2xl bg-brand-light px-3 py-2.5 ${facts.length > 0 ? 'mt-3' : ''}`}>
            <CodeXml size={20} className="mt-0.5 shrink-0 text-brand-dark" aria-hidden />
            <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-slate-800">{blurb}</p>
          </div>
        )}

        {(match.score > 0 || profile.availability) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {match.score > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light py-0.5 pl-1 pr-2.5 text-[12.5px] font-extrabold text-slate-900" title={`${match.score}% of your skills`}>
                <MiniRing value={match.score} />
                {match.score}% match
              </span>
            )}
            {profile.availability && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-1 text-[12.5px] font-semibold text-brand-dark">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">{labelFor(AVAILABILITY, profile.availability)}</span>
              </span>
            )}
          </div>
        )}

        {visibleSkills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {visibleSkills.map((sk) => {
              const shared = match.shared.has(skillId(sk));
              return (
                <span key={skillId(sk) || skillName(sk)} className={`rounded-full px-3 py-1 text-[13px] font-medium ${shared ? 'bg-brand text-white' : 'bg-brand-light text-brand-dark'}`}>
                  {skillName(sk)}
                </span>
              );
            })}
            {extraSkills > 0 && <span className="rounded-full bg-slate-100 px-3 py-1 text-[13px] font-medium text-slate-500">+{extraSkills}</span>}
          </div>
        )}

        {/* Actions */}
        <div className="dc-dev-actions pointer-events-auto relative z-10 mt-auto grid grid-cols-2 gap-2.5 pt-4">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleConnect}
            disabled={connectStatus === 'sending' || connectStatus === 'sent'}
            className={`inline-flex h-11 !min-h-0 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14.5px] font-semibold transition-colors disabled:cursor-default ${
              connectStatus === 'sent'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300'
                : 'bg-brand-dark text-white shadow-[0_8px_16px_-8px_rgba(8,127,143,0.8)] hover:bg-brand active:bg-brand'
            }`}
          >
            {connectStatus === 'sent' ? <Check size={17} className="dc-btn-ic shrink-0" /> : <UserPlus size={17} className="dc-btn-ic shrink-0" />}
            <span>{connectLabel}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleMessage}
            disabled={messaging}
            aria-label={`Message ${name}`}
            className="inline-flex h-11 !min-h-0 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-brand-dark bg-white px-3 text-[14.5px] font-semibold text-brand-dark transition-colors hover:bg-brand-light disabled:opacity-70"
          >
            <MessageCircle size={17} className="dc-btn-ic shrink-0" />
            <span>{messaging ? 'Opening…' : 'Message'}</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
};

export default Developers;