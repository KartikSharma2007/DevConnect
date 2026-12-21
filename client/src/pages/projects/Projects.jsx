import { useState, useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Rocket, Users, Clock, FolderOpen, Bookmark, LayoutGrid, Rows3, X,
  ArrowUpDown, DoorOpen, SearchX, Signal, Plus, SlidersHorizontal, Check,
} from 'lucide-react';
import { fetchProjects } from '../../store/slices/projectSlice';
import projectsHero from '../../assets/projects-hero.webp';
import {
  CATEGORY_OPTIONS, TIME_COMMITMENT_OPTIONS, ROLE_OPTIONS, labelOf, categoryOf,
} from '../../components/project/projectOptions';

/* ------------------------------------------------------------------ */
/* Look-up tables                                                      */
/* ------------------------------------------------------------------ */

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'recruiting', label: 'Recruiting' },
  { value: 'active', label: 'Active' },
  { value: 'planning', label: 'Planning' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

const STATUS_LOOK = {
  planning:   { pill: 'bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300',          dot: 'bg-blue-500' },
  recruiting: { pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300', dot: 'bg-emerald-500' },
  active:     { pill: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300',          dot: 'bg-cyan-500' },
  completed:  { pill: 'bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300',  dot: 'bg-violet-500' },
  archived:   { pill: 'bg-slate-100 text-slate-500 dark:bg-slate-400/10 dark:text-slate-400',     dot: 'bg-slate-400' },
};

const DIFFICULTY_LOOK = {
  beginner:     { label: 'Beginner',     bars: 1, color: 'text-emerald-600 dark:text-emerald-300' },
  intermediate: { label: 'Intermediate', bars: 2, color: 'text-amber-600 dark:text-amber-300' },
  advanced:     { label: 'Advanced',     bars: 3, color: 'text-orange-600 dark:text-orange-300' },
  expert:       { label: 'Expert',       bars: 4, color: 'text-rose-600 dark:text-rose-300' },
};

// Cover gradients used when a project has no image — one per category
const COVER_GRADIENT = {
  web:           'from-cyan-600 via-sky-700 to-slate-900',
  mobile:        'from-fuchsia-600 via-purple-700 to-slate-900',
  ai:            'from-violet-600 via-indigo-700 to-slate-900',
  data:          'from-emerald-600 via-teal-700 to-slate-900',
  devops:        'from-orange-500 via-rose-700 to-slate-900',
  cybersecurity: 'from-red-600 via-rose-800 to-slate-900',
  opensource:    'from-lime-600 via-green-700 to-slate-900',
  blockchain:    'from-amber-500 via-orange-700 to-slate-900',
  other:         'from-slate-500 via-slate-700 to-slate-900',
};

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'spots',  label: 'Most spots open' },
  { value: 'team',   label: 'Largest team' },
  { value: 'title',  label: 'Title A–Z' },
];

const SAVED_KEY = 'devconnect:saved-projects';
const VIEW_KEY = 'devconnect:projects-view';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const spotsLeft = (p) => Math.max((p.team_size ?? 0) - (p.member_count ?? 0), 0);
const isJoinable = (p) => p.is_open !== false && spotsLeft(p) > 0 && !['completed', 'archived'].includes(p.status);

const timeAgo = (iso) => {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  return mo < 12 ? `${mo}mo ago` : `${Math.floor(mo / 12)}y ago`;
};

const readStorage = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};
const writeStorage = (key, value) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
};

const hideScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const Projects = () => {
  const dispatch = useDispatch();
  const { projects, loading } = useSelector((state) => state.project);

  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [openOnly, setOpenOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [view, setView] = useState(() => readStorage(VIEW_KEY, 'grid'));
  const [saved, setSaved] = useState(() => readStorage(SAVED_KEY, []));
  const [sheetOpen, setSheetOpen] = useState(false);

  // Search + category go to the server; status/open/saved/sort are applied locally
  // so the status tabs can show live counts without extra requests.
  useEffect(() => {
    const params = { page_size: 60 };
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (category) params.category = category;
    const t = setTimeout(() => dispatch(fetchProjects(params)), searchQuery ? 300 : 0);
    return () => clearTimeout(t);
  }, [dispatch, searchQuery, category]);

  // Mobile filter sheet: lock page scroll and close on Escape
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setSheetOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [sheetOpen]);

  const changeView = (v) => { setView(v); writeStorage(VIEW_KEY, v); };

  const toggleSaved = useCallback((id) => {
    setSaved((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeStorage(SAVED_KEY, next);
      return next;
    });
  }, []);

  const all = useMemo(() => (Array.isArray(projects) ? projects : []), [projects]);

  const stats = useMemo(() => ({
    total: all.length,
    recruiting: all.filter((p) => p.status === 'recruiting').length,
    spots: all.filter(isJoinable).reduce((sum, p) => sum + spotsLeft(p), 0),
  }), [all]);

  const statusCounts = useMemo(() => {
    const counts = { '': all.length };
    all.forEach((p) => { counts[p.status] = (counts[p.status] || 0) + 1; });
    return counts;
  }, [all]);

  const visible = useMemo(() => {
    let list = all.filter((p) => (
      (!status || p.status === status)
      && (!openOnly || isJoinable(p))
      && (!savedOnly || saved.includes(p.id))
    ));
    const by = {
      newest: (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0),
      spots: (a, b) => spotsLeft(b) - spotsLeft(a),
      team: (a, b) => (b.team_size ?? 0) - (a.team_size ?? 0),
      title: (a, b) => String(a.title).localeCompare(String(b.title)),
    }[sort];
    list = [...list].sort(by);
    return list;
  }, [all, status, openOnly, savedOnly, saved, sort]);

  const hasFilters = Boolean(searchQuery || category || status || openOnly || savedOnly);
  const clearAll = () => {
    setSearchQuery(''); setCategory(''); setStatus(''); setOpenOnly(false); setSavedOnly(false);
  };

  const initialLoad = loading && all.length === 0;
  const sheetFilterCount = (category ? 1 : 0) + (openOnly ? 1 : 0) + (sort !== 'newest' ? 1 : 0);

  return (
    <div className="dc-fresh space-y-6 sm:space-y-8">
      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-[#06424b] px-4 py-5 text-white shadow-lg2 sm:rounded-[28px] sm:px-10 sm:py-10">
        {/* Background banner image + dark fade so the heading, search and stats stay readable */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <img
            src={projectsHero}
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06202b]/95 via-[#0a2c3a]/70 to-[#0a2c3a]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#041a22]/50 via-transparent to-transparent" />
        </div>

        <div className="relative z-10 grid gap-7 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-xl">
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Find a team to build with
            </h1>
            <p className="mt-2 hidden max-w-md text-sm text-slate-300 sm:block sm:text-base">
              Join a project that needs your skills, or start your own and recruit people for it.
            </p>

            <div className="relative mt-4 sm:mt-6">
              <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects by name or description"
                aria-label="Search projects"
                className="w-full rounded-full border border-white/15 bg-white/10 py-3.5 pl-11 pr-11 text-sm text-white placeholder:text-slate-400 backdrop-blur-md transition focus:border-cyan-300/60 focus:bg-white/15 focus:outline-none focus:ring-4 focus:ring-cyan-400/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            {/* Phone only: one-line stats under the search box */}
            <p className="mt-3 text-xs text-slate-300 sm:hidden">
              <span className="font-bold text-white">{stats.total}</span> projects
              <span className="mx-1.5 text-slate-500">|</span>
              <span className="font-bold text-white">{stats.recruiting}</span> recruiting
              <span className="mx-1.5 text-slate-500">|</span>
              <span className="font-bold text-white">{stats.spots}</span> spots open
            </p>
          </div>

          <div className="hidden flex-col gap-4 sm:flex sm:flex-row sm:items-end sm:gap-6 lg:flex-col lg:items-end">
            <dl className="grid grid-cols-3 gap-2 sm:gap-3">
              <HeroStat label="Projects" value={stats.total} />
              <HeroStat label="Recruiting" value={stats.recruiting} />
              <HeroStat label="Spots open" value={stats.spots} />
            </dl>
            <Link
              to="/projects/create"
              className="btn-3d inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
            >
              <Rocket size={17} /> Create project
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------- Filters ---------------- */}
      <section aria-label="Filters" className="space-y-3">
        {/* Status tabs with counts */}
        <div role="tablist" aria-label="Project status" className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 ${hideScrollbar}`}>
          {STATUS_TABS.map((tab) => {
            const active = status === tab.value;
            const count = statusCounts[tab.value] ?? 0;
            return (
              <button
                key={tab.value || 'all'}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setStatus(tab.value)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-4 sm:px-4 focus-visible:ring-brand-light ${
                  active
                    ? 'border-brand bg-brand text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.value && <span className={`h-2 w-2 rounded-full ${active ? 'bg-white' : STATUS_LOOK[tab.value].dot}`} />}
                {tab.label}
                <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Category chips */}
        <div className={`-mx-4 hidden gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex sm:flex-wrap sm:px-0 ${hideScrollbar}`}>
          <CategoryChip active={category === ''} onClick={() => setCategory('')} label="All categories" />
          {CATEGORY_OPTIONS.map((o) => (
            <CategoryChip key={o.value} icon={o.icon} active={category === o.value} onClick={() => setCategory(category === o.value ? '' : o.value)} label={o.label} />
          ))}
        </div>

        {/* Toolbar */}
        {/* Phone toolbar */}
        <div className="flex items-center gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 active:bg-slate-100"
          >
            <SlidersHorizontal size={17} /> Filters and sort
            {sheetFilterCount > 0 && (
              <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{sheetFilterCount}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            aria-pressed={savedOnly}
            aria-label={savedOnly ? 'Show all projects' : 'Show saved projects'}
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
              savedOnly ? 'border-brand bg-brand-light text-brand-dark' : 'border-slate-200 bg-white text-slate-600 active:bg-slate-100'
            }`}
          >
            <Bookmark size={18} className={savedOnly ? 'fill-current' : ''} />
            {saved.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-slate-900 px-1 text-[11px] font-bold text-white dark:bg-brand">{saved.length}</span>
            )}
          </button>
        </div>

        {/* Desktop toolbar */}
        <div className="hidden flex-wrap items-center gap-2 sm:flex sm:gap-3">
          <ToggleButton active={openOnly} onClick={() => setOpenOnly((v) => !v)} icon={DoorOpen}>Has open spots</ToggleButton>
          <ToggleButton active={savedOnly} onClick={() => setSavedOnly((v) => !v)} icon={Bookmark}>
            Saved{saved.length > 0 && <span className="tabular-nums"> ({saved.length})</span>}
          </ToggleButton>

          <div className="ml-auto flex items-center gap-2">
            <label className="relative inline-flex items-center">
              <ArrowUpDown size={15} className="pointer-events-none absolute left-3 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort projects"
                className="appearance-none rounded-full border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm font-medium text-slate-700 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
              >
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>

            <div role="group" aria-label="Layout" className="hidden rounded-full border border-slate-200 bg-white p-0.5 sm:inline-flex">
              {[{ v: 'grid', Icon: LayoutGrid, l: 'Grid view' }, { v: 'list', Icon: Rows3, l: 'List view' }].map(({ v, Icon, l }) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => changeView(v)}
                  aria-label={l}
                  aria-pressed={view === v}
                  className={`flex h-8 w-9 items-center justify-center rounded-full transition-colors ${view === v ? 'bg-brand text-white' : 'text-slate-500 hover:text-slate-900'}`}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm text-slate-500" aria-live="polite">
          <span>
            {initialLoad ? 'Loading projects' : `${visible.length} project${visible.length === 1 ? '' : 's'}`}
            {category && !initialLoad && <> in {categoryOf(category).label}</>}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearAll} className="font-semibold text-brand hover:underline">
              Clear all filters
            </button>
          )}
        </div>
      </section>

      {/* ---------------- Results ---------------- */}
      {initialLoad ? (
        <>
          <div className="flex flex-col gap-3 sm:hidden">
            {Array.from({ length: 5 }).map((_, i) => <MobileSkeleton key={i} />)}
          </div>
          <div className="hidden gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        </>
      ) : visible.length > 0 ? (
        <>
          {/* Phone: compact rows so more projects fit on screen */}
          <div className="flex flex-col gap-3 sm:hidden">
            {visible.map((p, i) => (
              <MobileProjectCard key={p.id} project={p} index={i} saved={saved.includes(p.id)} onToggleSaved={toggleSaved} />
            ))}
          </div>

          {/* Tablet and desktop */}
          <div className={view === 'list' ? 'hidden gap-4 sm:grid' : 'hidden gap-5 sm:grid sm:grid-cols-2 xl:grid-cols-3'}>
            {visible.map((p, i) => (
              <ProjectCard key={p.id} project={p} index={i} layout={view} saved={saved.includes(p.id)} onToggleSaved={toggleSaved} />
            ))}
          </div>
        </>
      ) : null}

      {!initialLoad && visible.length === 0 && (
        <EmptyState hasFilters={hasFilters} savedOnly={savedOnly} onClear={clearAll} />
      )}

      {/* Phone: small floating create button */}
      {!sheetOpen && (
        <Link
          to="/projects/create"
          aria-label="Create project"
          className="btn-solid fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-10 items-center gap-1.5 rounded-full pl-3 pr-4 text-[13px] font-semibold shadow-lg sm:hidden"
        >
          <Plus size={16} strokeWidth={2.6} /> New
        </Link>
      )}

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        category={category} setCategory={setCategory}
        sort={sort} setSort={setSort}
        openOnly={openOnly} setOpenOnly={setOpenOnly}
        resultCount={visible.length}
        onReset={() => { setCategory(''); setSort('newest'); setOpenOnly(false); }}
        activeCount={sheetFilterCount}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const HeroStat = ({ label, value }) => (
  <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-2.5 text-center backdrop-blur sm:min-w-[5.5rem] sm:px-4">
    <dd className="text-xl font-extrabold tabular-nums sm:text-2xl">{value}</dd>
    <dt className="text-[11px] font-medium text-slate-300 sm:text-xs">{label}</dt>
  </div>
);

const CategoryChip = ({ icon: Icon, label, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-light ${
      active
        ? 'bg-slate-900 text-white dark:bg-brand/20 dark:text-cyan-200 dark:ring-1 dark:ring-cyan-400/40'
        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
    }`}
  >
    {Icon && <Icon size={14} />}
    {label}
  </button>
);

const ToggleButton = ({ active, onClick, icon: Icon, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-light ${
      active
        ? 'border-brand bg-brand-light text-brand-dark'
        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
    }`}
  >
    <Icon size={15} className={active && Icon === Bookmark ? 'fill-current' : ''} />
    {children}
  </button>
);

const Avatar = ({ name }) => (
  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-indigo-500 text-[11px] font-bold uppercase text-white">
    {(name || '?').charAt(0)}
  </span>
);

const SkeletonCard = () => (
  <div className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <div className="h-32 bg-slate-100" />
    <div className="space-y-3 p-5">
      <div className="h-4 w-2/3 rounded bg-slate-100" />
      <div className="h-3 w-full rounded bg-slate-100" />
      <div className="h-3 w-4/5 rounded bg-slate-100" />
      <div className="h-2 w-full rounded-full bg-slate-100" />
    </div>
  </div>
);

const EmptyState = ({ hasFilters, savedOnly, onClear }) => (
  <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 px-6 py-14 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
      {hasFilters ? <SearchX size={26} /> : <FolderOpen size={26} />}
    </div>
    <h3 className="mt-4 text-lg font-bold text-slate-900">
      {savedOnly ? 'No saved projects yet' : hasFilters ? 'No projects match these filters' : 'No projects yet'}
    </h3>
    <p className="mt-1 max-w-sm text-sm text-slate-500">
      {savedOnly
        ? 'Tap the bookmark on any project to keep it here for later.'
        : hasFilters
          ? 'Try a different keyword, or remove a filter to see more.'
          : 'Be the first to start one and invite people to join.'}
    </p>
    <div className="mt-5 flex flex-wrap justify-center gap-3">
      {hasFilters && (
        <button type="button" onClick={onClear} className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-300">
          Clear filters
        </button>
      )}
      <Link to="/projects/create" className="btn-3d rounded-full px-6 py-2.5 text-sm font-semibold">Create project</Link>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Phone-only pieces                                                   */
/* ------------------------------------------------------------------ */

const MobileSkeleton = () => (
  <div className="flex animate-pulse gap-3 rounded-2xl border border-slate-200 bg-white p-3">
    <div className="h-20 w-20 shrink-0 rounded-xl bg-slate-100" />
    <div className="flex-1 space-y-2.5 py-1">
      <div className="h-3 w-1/3 rounded bg-slate-100" />
      <div className="h-4 w-3/4 rounded bg-slate-100" />
      <div className="h-3 w-full rounded bg-slate-100" />
    </div>
  </div>
);

const MobileProjectCard = ({ project, index, saved, onToggleSaved }) => {
  const {
    id, title, short_description, owner, technologies = [], status, category, image,
    team_size, member_count, created_at, difficulty,
  } = project;
  const cat = categoryOf(category);
  const CatIcon = cat.icon;
  const look = STATUS_LOOK[status] || STATUS_LOOK.archived;
  const diff = DIFFICULTY_LOOK[difficulty];
  const left = spotsLeft(project);
  const joinable = isJoinable(project);
  const filled = team_size ? Math.min(((member_count ?? 0) / team_size) * 100, 100) : 0;
  const spotsText = !joinable
    ? (project.is_open === false ? 'Closed' : left === 0 ? 'Team full' : 'Closed')
    : `${left} spot${left === 1 ? '' : 's'} left`;

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, delay: Math.min(index, 6) * 0.03 }}
      className="relative rounded-2xl border border-slate-200 bg-white p-3 transition-colors active:bg-slate-50 focus-within:border-brand"
    >
      <div className="flex gap-3">
        {/* Square cover */}
        <div className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br ${COVER_GRADIENT[category] || COVER_GRADIENT.other}`}>
          {image ? (
            <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/90"><CatIcon size={28} /></div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold capitalize ${look.pill}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${look.dot}`} />
                {status}
              </span>
              <h3 className="mt-1 text-[15px] font-bold leading-snug text-slate-900">
                <Link to={`/projects/${id}`} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
                  <span className="line-clamp-1">{title}</span>
                </Link>
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onToggleSaved(id)}
              aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
              aria-pressed={saved}
              className={`relative z-10 -mr-1.5 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                saved ? 'text-brand-dark dark:text-cyan-300' : 'text-slate-400 active:bg-slate-100'
              }`}
            >
              <Bookmark size={20} className={saved ? 'fill-current' : ''} />
            </button>
          </div>
          {short_description && <p className="line-clamp-2 text-[13px] leading-snug text-slate-500">{short_description}</p>}
        </div>
      </div>

      {technologies.length > 0 && (
        <div className="mt-2.5 flex gap-1.5 overflow-hidden">
          {technologies.slice(0, 3).map((tech) => (
            <span key={tech} className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">{String(tech)}</span>
          ))}
          {technologies.length > 3 && <span className="shrink-0 px-1 py-0.5 text-[11px] text-slate-400">+{technologies.length - 3}</span>}
        </div>
      )}

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-slate-600">
            <Users size={13} /> {member_count ?? 0}/{team_size ?? '?'}
          </span>
          <span className={`font-semibold ${joinable ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-400'}`}>{spotsText}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div className={`h-full rounded-full ${joinable ? 'bg-brand' : 'bg-slate-400'}`} style={{ width: `${filled}%` }} />
        </div>
      </div>

      <p className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
        <Avatar name={owner?.username} />
        <span className="truncate font-medium text-slate-600">{owner?.username || 'Unknown'}</span>
        {created_at && <span className="shrink-0">{timeAgo(created_at)}</span>}
        {diff && <span className={`ml-auto shrink-0 font-medium ${diff.color}`}>{diff.label}</span>}
      </p>
    </motion.article>
  );
};

const FilterSheet = ({
  open, onClose, category, setCategory, sort, setSort, openOnly, setOpenOnly, resultCount, onReset, activeCount,
}) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-[95] sm:hidden" role="dialog" aria-modal="true" aria-label="Filters and sort">
        <motion.button
          type="button"
          aria-label="Close filters"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        />
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 340 }}
          className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-white shadow-2xl"
        >
          <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-300" />
          <div className="flex items-center justify-between px-5 pb-2 pt-3">
            <h2 className="text-lg font-bold text-slate-900">Filters and sort</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-4">
            <fieldset>
              <legend className="mb-2.5 text-sm font-semibold text-slate-900">Category</legend>
              <div className="flex flex-wrap gap-2">
                <CategoryChip active={category === ''} onClick={() => setCategory('')} label="All" />
                {CATEGORY_OPTIONS.map((o) => (
                  <CategoryChip key={o.value} icon={o.icon} active={category === o.value} onClick={() => setCategory(category === o.value ? '' : o.value)} label={o.label} />
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1 text-sm font-semibold text-slate-900">Sort by</legend>
              <div className="divide-y divide-slate-100">
                {SORTS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSort(s.value)}
                    aria-pressed={sort === s.value}
                    className="flex h-12 w-full items-center justify-between text-left text-sm text-slate-700"
                  >
                    <span className={sort === s.value ? 'font-semibold text-slate-900' : ''}>{s.label}</span>
                    {sort === s.value && <Check size={18} className="text-brand" />}
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              role="switch"
              aria-checked={openOnly}
              onClick={() => setOpenOnly(!openOnly)}
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-slate-900">Only projects with open spots</span>
                <span className="mt-0.5 block text-xs text-slate-500">Hides full, closed and finished projects</span>
              </span>
              <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${openOnly ? 'bg-brand' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${openOnly ? 'left-[1.4rem]' : 'left-0.5'}`} />
              </span>
            </button>
          </div>

          <div className="flex gap-3 border-t border-slate-200 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            <button
              type="button"
              onClick={onReset}
              disabled={activeCount === 0}
              className="h-12 rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              Reset
            </button>
            <button type="button" onClick={onClose} className="btn-3d h-12 flex-1 rounded-full text-sm font-semibold">
              Show {resultCount} project{resultCount === 1 ? '' : 's'}
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

/* ------------------------------------------------------------------ */
/* Project card (grid + list share one component)                      */
/* ------------------------------------------------------------------ */

const ProjectCard = ({ project, index, layout, saved, onToggleSaved }) => {
  const {
    id, title, short_description, owner, technologies = [], status, category, image,
    team_size, member_count, time_commitment, difficulty, roles_needed = [], created_at,
  } = project;

  const cat = categoryOf(category);
  const CatIcon = cat.icon;
  const look = STATUS_LOOK[status] || STATUS_LOOK.archived;
  const diff = DIFFICULTY_LOOK[difficulty];
  const left = spotsLeft(project);
  const joinable = isJoinable(project);
  const filled = team_size ? Math.min(((member_count ?? 0) / team_size) * 100, 100) : 0;
  const isList = layout === 'list';

  const spotsText = !joinable
    ? (project.is_open === false ? 'Not accepting requests' : left === 0 ? 'Team is full' : 'Closed')
    : `${left} spot${left === 1 ? '' : 's'} left`;

  return (
    <motion.article
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.03 }}
      className={`group relative overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-brand/60 focus-within:border-brand ${
        isList ? 'flex flex-col sm:flex-row sm:items-stretch' : 'flex flex-col'
      }`}
    >
      {/* Cover */}
      <div className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${COVER_GRADIENT[category] || COVER_GRADIENT.other} ${isList ? 'h-32 sm:h-auto sm:w-52' : 'h-32 sm:h-36'}`}>
        {image ? (
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <>
            <CatIcon size={isList ? 90 : 110} strokeWidth={1.25} className="absolute -bottom-4 -right-3 text-white/15" />
            <CatIcon size={30} className="absolute left-4 top-4 text-white/90" />
          </>
        )}
        <span className={`absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold capitalize backdrop-blur ${look.pill} bg-white/90 dark:bg-slate-900/70`}>
          <span className={`h-1.5 w-1.5 rounded-full ${look.dot}`} />
          {status}
        </span>
      </div>

      {/* Body */}
      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">{cat.label}{created_at ? ` · ${timeAgo(created_at)}` : ''}</p>
            <h3 className="mt-0.5 text-lg font-bold leading-snug text-slate-900">
              {/* The title link stretches over the whole card so the card is one tap target */}
              <Link to={`/projects/${id}`} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
                <span className="line-clamp-2 transition-colors group-hover:text-brand-dark dark:group-hover:text-cyan-300">{title}</span>
              </Link>
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onToggleSaved(id)}
            aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
            aria-pressed={saved}
            className={`relative z-10 -mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
              saved ? 'bg-brand-light text-brand-dark' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
          >
            <Bookmark size={18} className={saved ? 'fill-current' : ''} />
          </button>
        </div>

        {short_description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">{short_description}</p>
        )}

        {technologies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {technologies.slice(0, 4).map((tech) => (
              <span key={tech} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">{String(tech)}</span>
            ))}
            {technologies.length > 4 && <span className="px-1 py-0.5 text-xs text-slate-400">+{technologies.length - 4}</span>}
          </div>
        )}

        {roles_needed.length > 0 && joinable && (
          <p className="mt-3 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Looking for </span>
            {roles_needed.slice(0, 3).map((r) => labelOf(ROLE_OPTIONS, r)).join(', ')}
            {roles_needed.length > 3 && ` +${roles_needed.length - 3}`}
          </p>
        )}

        {/* Footer */}
        <div className="mt-auto pt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Users size={13} /> {member_count ?? 0} of {team_size ?? '?'} joined
            </span>
            <span className={`font-semibold ${joinable ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-400'}`}>{spotsText}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={team_size || 0} aria-valuenow={member_count ?? 0} aria-label="Team filled">
            <div className={`h-full rounded-full ${joinable ? 'bg-brand' : 'bg-slate-400'}`} style={{ width: `${filled}%` }} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="inline-flex min-w-0 items-center gap-2">
              <Avatar name={owner?.username} />
              <span className="truncate font-medium text-slate-600">{owner?.username || 'Unknown'}</span>
            </span>
            <span className="inline-flex items-center gap-3">
              {diff && (
                <span className={`inline-flex items-center gap-1 font-medium ${diff.color}`} title={`Difficulty: ${diff.label}`}>
                  <Signal size={13} /> {diff.label}
                </span>
              )}
              {time_commitment && (
                <span className="inline-flex items-center gap-1"><Clock size={13} /> {labelOf(TIME_COMMITMENT_OPTIONS, time_commitment)}</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  );
};

export default Projects;