import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown, ArrowUp, Bell, Clock3, Code2, FolderGit2, Home, LoaderCircle,
  MessageSquare, Search, Settings, Sparkles, UserRound, Users, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../../utils/axios';
import { addToast } from '../Toast';

const CATEGORIES = [
  ['all', 'All'],
  ['developers', 'Developers'],
  ['projects', 'Projects'],
  ['skills', 'Skills'],
  ['messages', 'Messages'],
  ['pages', 'Pages'],
];

const PAGES = [
  { type: 'page', id: 'home', name: 'Home', to: '/', keywords: 'landing start', icon: Home },
  { type: 'page', id: 'dashboard', name: 'Dashboard', to: '/dashboard', keywords: 'overview workspace', icon: Home },
  { type: 'page', id: 'developers', name: 'Developers', to: '/developers', keywords: 'people talent teammates', icon: Users },
  { type: 'page', id: 'projects', name: 'Projects', to: '/projects', keywords: 'collaboration work', icon: FolderGit2 },
  { type: 'page', id: 'messages', name: 'Messages', to: '/messages', keywords: 'chat conversations', icon: MessageSquare },
  { type: 'page', id: 'profile', name: 'Profile', to: '/profile', keywords: 'account me', icon: UserRound },
  { type: 'page', id: 'settings', name: 'Settings', to: '/settings', keywords: 'preferences account', icon: Settings },
  { type: 'page', id: 'notifications', name: 'Notifications', to: '/notifications', keywords: 'alerts', icon: Bell },
  { type: 'page', id: 'about', name: 'About DevConnect', to: '/about', keywords: 'about us', icon: Sparkles },
  { type: 'page', id: 'contact', name: 'Contact', to: '/contact', keywords: 'support help', icon: MessageSquare },
];

const EMPTY_RESULTS = { developers: [], projects: [], skills: [], messages: [] };
const EMPTY_SUGGESTIONS = { developers: [], projects: [] };

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const Highlight = ({ text = '', query }) => {
  if (!query) return text;
  const parts = String(text).split(new RegExp(`(${escapeRegExp(query)})`, 'ig'));
  return parts.map((part, index) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={`${part}-${index}`} className="rounded bg-cyan-100 px-0.5 text-inherit dark:bg-cyan-300/20">{part}</mark>
      : part
  );
};

const getResultTitle = (item) => item.name || item.title || item.query || '';

export const useGlobalSearch = (isAuthenticated, enabled = true, userId = null) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const desktopRef = useRef(null);
  const mobileRef = useRef(null);
  const desktopInputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const ownerKey = isAuthenticated ? userId : null;

  const close = useCallback(() => setOpen(false), []);
  const openSearch = useCallback(() => {
    if (!open) setLoading(true);
    setOpen(true);
    setError('');
    setHistoryError('');
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => {
      const input = window.matchMedia('(min-width: 768px)').matches
        ? desktopInputRef.current
        : mobileInputRef.current;
      input?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const searchQuery = query.trim();
    const timer = window.setTimeout(async () => {
      try {
        const response = await axiosInstance.get('/search/', {
          params: { q: searchQuery },
          signal: controller.signal,
        });
        setData({ ownerKey, payload: response.data });
      } catch (requestError) {
        if (!controller.signal.aborted) {
          const queryError = requestError.response?.data?.q;
          setError(
            (Array.isArray(queryError) ? queryError[0] : queryError) ||
            requestError.response?.data?.detail ||
            'Search is temporarily unavailable. Please try again.'
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, searchQuery ? 350 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, ownerKey, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutsidePress = (event) => {
      if (desktopRef.current?.contains(event.target) || mobileRef.current?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', onOutsidePress);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePress);
    };
  }, [close, open]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onGlobalShortcut = (event) => {
      if (event.key === 'Escape' && open) {
        close();
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      const target = event.target;
      const isSearchInput = target === desktopInputRef.current || target === mobileInputRef.current;
      const isEditing = target instanceof HTMLElement && (
        target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      );
      if (isEditing && !isSearchInput) return;
      event.preventDefault();
      openSearch();
    };
    window.addEventListener('keydown', onGlobalShortcut);
    return () => window.removeEventListener('keydown', onGlobalShortcut);
  }, [close, enabled, open, openSearch]);

  const visibleData = data?.ownerKey === ownerKey ? data.payload : null;
  const searchResults = visibleData?.query === query.trim() ? visibleData.results || EMPTY_RESULTS : EMPTY_RESULTS;
  const suggestions = visibleData?.suggestions || EMPTY_SUGGESTIONS;
  const pageResults = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return PAGES.filter((page) =>
      !normalized || `${page.name} ${page.keywords}`.toLowerCase().includes(normalized)
    );
  }, [query]);

  const sections = useMemo(() => {
    const searching = Boolean(query.trim());
    const source = searching
      ? searchResults
      : { ...EMPTY_RESULTS, ...suggestions };
    const allSections = [
      { id: 'developers', title: searching ? 'Developers' : 'Suggested developers', items: source.developers || [] },
      { id: 'projects', title: searching ? 'Projects' : 'Suggested projects', items: source.projects || [] },
      { id: 'skills', title: 'Matching skills', items: source.skills || [] },
      { id: 'messages', title: 'Messages', items: source.messages || [] },
      { id: 'pages', title: 'Pages', items: pageResults },
    ];
    return allSections
      .filter((section) => category === 'all' || section.id === category)
      .map((section) => ({
        ...section,
        items: section.items.map((item) => ({
          ...item,
          _key: `${section.id}:${item.id}`,
        })),
      }));
  }, [category, pageResults, query, searchResults, suggestions]);

  const navigableItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);

  const updateQuery = useCallback((value) => {
    if (!open || value !== query) setLoading(true);
    setQuery(value);
    setSelectedIndex(0);
    setOpen(true);
    setError('');
  }, [open, query]);

  const updateCategory = useCallback((value) => {
    setCategory(value);
    setSelectedIndex(0);
  }, []);

  const applySearchQuery = useCallback((value) => {
    if (!open || value !== query) setLoading(true);
    setQuery(value);
    setCategory('all');
    setSelectedIndex(0);
    setOpen(true);
    setError('');
  }, [open, query]);

  const recordRecent = useCallback(async (value) => {
    if (!isAuthenticated || !value) return;
    try {
      const response = await axiosInstance.post('/search/recent/', { query: value });
      setData((current) => current?.ownerKey === ownerKey ? {
        ...current,
        payload: { ...current.payload, recent_searches: response.data.recent_searches },
      } : current);
      setHistoryError('');
    } catch (requestError) {
      console.error('Could not save search history:', requestError);
      setHistoryError('Could not save this search to your history.');
      addToast({ verb: 'system', description: 'Could not save this search to your history.' });
    }
  }, [isAuthenticated, ownerKey]);

  const selectResult = useCallback((item) => {
    if (item.query && !item.to) {
      applySearchQuery(item.query);
      return;
    }
    const currentQuery = query.trim();
    close();
    if (currentQuery) void recordRecent(currentQuery);
    if (item.to) navigate(item.to);
  }, [applySearchQuery, close, navigate, query, recordRecent]);

  const removeRecent = useCallback(async (id) => {
    try {
      await axiosInstance.delete(`/search/recent/${encodeURIComponent(id)}/`);
      setData((current) => current?.ownerKey === ownerKey ? {
        ...current,
        payload: {
          ...current.payload,
          recent_searches: (current.payload.recent_searches || []).filter((item) => item.id !== id),
        },
      } : current);
      setHistoryError('');
    } catch (requestError) {
      console.error('Could not remove recent search:', requestError);
      setHistoryError('Could not remove that recent search.');
    }
  }, [ownerKey]);

  const clearRecent = useCallback(async () => {
    try {
      await axiosInstance.delete('/search/recent/');
      setData((current) => current?.ownerKey === ownerKey ? {
        ...current,
        payload: { ...current.payload, recent_searches: [] },
      } : current);
      setHistoryError('');
    } catch (requestError) {
      console.error('Could not clear recent searches:', requestError);
      setHistoryError('Could not clear your recent searches.');
    }
  }, [ownerKey]);

  const handleResultKeyDown = useCallback((event) => {
    if (event.key === 'ArrowDown' && navigableItems.length) {
      event.preventDefault();
      setSelectedIndex((index) => (index + 1) % navigableItems.length);
    } else if (event.key === 'ArrowUp' && navigableItems.length) {
      event.preventDefault();
      setSelectedIndex((index) => (index - 1 + navigableItems.length) % navigableItems.length);
    } else if (event.key === 'Enter' && navigableItems[selectedIndex]) {
      event.preventDefault();
      selectResult(navigableItems[selectedIndex]);
    }
  }, [navigableItems, selectResult, selectedIndex]);

  return {
    state: {
      open, openSearch, close, query, updateQuery, category, setCategory: updateCategory,
      data: visibleData, loading, error, historyError, sections, navigableItems, selectedIndex,
      setSelectedIndex, handleResultKeyDown, selectResult, applySearchQuery, removeRecent,
      clearRecent,
    },
    refs: { desktopRef, mobileRef, desktopInputRef, mobileInputRef },
  };
};

const ResultIcon = ({ item }) => {
  if (item.type === 'developer' || item.type === 'message') {
    if (item.avatar) {
      return <img src={item.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />;
    }
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-light text-sm font-bold text-brand-dark dark:bg-cyan-300/10 dark:text-cyan-300">
        {(item.name || item.username || 'U').slice(0, 1).toUpperCase()}
      </span>
    );
  }
  if (item.type === 'project' && item.thumbnail) {
    return <img src={item.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />;
  }
  const Icon = item.type === 'project' ? FolderGit2
    : item.type === 'skill' ? Code2
      : item.type === 'message' ? MessageSquare
        : item.icon || Search;
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
      <Icon size={18} />
    </span>
  );
};

const ResultDetails = ({ item, query }) => {
  if (item.type === 'developer') {
    return (
      <>
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"><Highlight text={getResultTitle(item)} query={query} /></p>
        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
          <Highlight text={`@${item.username}${item.role ? ` · ${item.role}` : ''}${item.location ? ` · ${item.location}` : ''}`} query={query} />
        </p>
        <div className="mt-1 flex min-w-0 flex-wrap gap-1">
          {(item.skills || []).slice(0, 3).map((skill) => (
            <span key={skill} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Highlight text={skill} query={query} /></span>
          ))}
          {item.availability && <span className="truncate rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">{item.availability}</span>}
        </div>
      </>
    );
  }
  if (item.type === 'project') {
    return (
      <>
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"><Highlight text={getResultTitle(item)} query={query} /></p>
        <p className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400"><Highlight text={item.description} query={query} /></p>
        <div className="mt-1 flex flex-wrap gap-1">
          {(item.technologies || []).slice(0, 3).map((technology) => (
            <span key={technology} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Highlight text={technology} query={query} /></span>
          ))}
          {item.status && <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] text-cyan-800 dark:bg-cyan-300/10 dark:text-cyan-200"><Highlight text={item.status} query={query} /></span>}
        </div>
      </>
    );
  }
  if (item.type === 'message') {
    return (
      <>
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Highlight text={item.name || item.username || item.sender} query={query} />
          {item.username && <span className="ml-1 font-normal text-slate-400 dark:text-slate-500">@{item.username}</span>}
        </p>
        <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400"><Highlight text={item.snippet} query={query} /></p>
      </>
    );
  }
  return (
    <>
      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"><Highlight text={getResultTitle(item)} query={query} /></p>
      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{item.category || (item.type === 'page' ? 'Page' : '')}</p>
    </>
  );
};

const SearchPanel = ({ search, inputRef, mobile = false }) => {
  const query = search.query.trim();
  const recent = search.data?.recent_searches || [];
  const popular = search.data?.popular_searches || [];
  const hasResults = search.sections.some((section) => section.items.length > 0);
  let rowIndex = 0;

  return (
    <>
      {mobile && (
        <motion.button
          type="button"
          aria-label="Close search"
          className="fixed inset-0 z-[104] bg-slate-950/25 md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={search.close}
        />
      )}
      <motion.div
        initial={{ opacity: 0, y: -7, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -5, scale: 0.99 }}
        transition={{ duration: 0.14 }}
        className={`dc-fresh z-[105] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 ${
          mobile
            ? 'fixed inset-x-2 top-[4.25rem] max-h-[calc(100dvh-5rem)] md:hidden'
            : 'absolute left-0 top-full mt-2 hidden w-[min(640px,calc(100vw-24px))] md:block'
        }`}
      >
        {mobile && (
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 dark:border-slate-700">
            <Search size={18} className="shrink-0 text-slate-400 dark:text-slate-500" />
            <input
              ref={inputRef}
              value={search.query}
              onChange={(event) => search.updateQuery(event.target.value)}
              onKeyDown={search.handleResultKeyDown}
              maxLength={100}
              placeholder="Search DevConnect..."
              aria-label="Search DevConnect"
              className="h-14 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <button type="button" onClick={search.close} aria-label="Close search" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
              <X size={18} />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-700">
          <div className="flex min-w-0 gap-1 overflow-x-auto" role="tablist" aria-label="Search categories">
            {CATEGORIES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={search.category === id}
                onClick={() => search.setCategory(id)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  search.category === id ? 'bg-slate-900 text-white dark:bg-cyan-300 dark:text-slate-950' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {!mobile && <kbd className="hidden shrink-0 rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-slate-700 dark:text-slate-500 sm:inline">ESC</kbd>}
        </div>

        <div
          id={mobile ? 'mobile-global-search-results' : 'global-search-results'}
          role="listbox"
          aria-label="Search results"
          className="max-h-[min(65vh,460px)] overflow-y-auto overscroll-contain p-2"
        >
          {search.error && (
            <div className="m-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-200" role="alert">
              {search.error}
            </div>
          )}
          {search.historyError && (
            <div className="m-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200" role="status">
              {search.historyError}
            </div>
          )}
          {search.loading && (
            <div className="flex items-center gap-2 px-3 py-4 text-sm text-slate-500 dark:text-slate-400" role="status">
              <LoaderCircle size={16} className="animate-spin text-brand dark:text-cyan-300" /> Searching DevConnect...
            </div>
          )}

          {!query && search.category === 'all' && recent.length > 0 && (
            <section className="px-1 pb-2">
              <div className="flex items-center justify-between px-2 py-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent searches</h3>
                <button type="button" onClick={search.clearRecent} className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200">Clear all</button>
              </div>
              {recent.map((item) => (
                <div key={item.id} className="group flex items-center rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800">
                  <button type="button" onClick={() => search.applySearchQuery(item.query)} className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left text-sm text-slate-700 dark:text-slate-200">
                    <Clock3 size={15} className="shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{item.query}</span>
                  </button>
                  <button type="button" onClick={() => search.removeRecent(item.id)} aria-label={`Remove ${item.query} from recent searches`} className="mr-2 rounded-md p-1 text-slate-300 opacity-0 hover:bg-slate-200 hover:text-slate-600 focus:opacity-100 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </section>
          )}

          {!query && search.category === 'all' && popular.length > 0 && (
            <section className="border-t border-slate-100 px-1 py-2 dark:border-slate-700">
              <h3 className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Popular searches</h3>
              <div className="flex flex-wrap gap-2 px-2 pb-1">
                {popular.map((item) => (
                  <button key={item.id} type="button" onClick={() => search.applySearchQuery(item.query)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-brand/40 hover:bg-brand-light/50 hover:text-brand-dark dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-cyan-400/50 dark:hover:bg-cyan-400/10 dark:hover:text-cyan-200">
                    <Highlight text={item.query} query="" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {search.sections.map((section) => {
            if (!section.items.length) return null;
            return (
              <section key={section.id} className="border-t border-slate-100 px-1 py-2 first:border-t-0 dark:border-slate-700">
                <h3 className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">{section.title}</h3>
                {section.items.map((item) => {
                  const index = rowIndex++;
                  const active = index === search.selectedIndex;
                  return (
                    <button
                      key={item._key}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => search.setSelectedIndex(index)}
                      onClick={() => search.selectResult(item)}
                      className={`flex w-full min-w-0 items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        active ? 'bg-brand-light/70 dark:bg-cyan-300/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ResultIcon item={item} />
                      <span className="min-w-0 flex-1"><ResultDetails item={item} query={query} /></span>
                    </button>
                  );
                })}
              </section>
            );
          })}

          {query && !search.loading && !search.error && !hasResults && (
            <div className="px-4 py-10 text-center">
              <Search size={22} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No results found</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try another name, skill, project, message, or page.</p>
            </div>
          )}

          {!query && !search.loading && !recent.length && !popular.length && !hasResults && (
            <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">Start typing to search DevConnect.</div>
          )}
        </div>

        <div className="hidden items-center justify-between border-t border-slate-100 px-4 py-2 text-[10px] text-slate-400 dark:border-slate-700 dark:text-slate-500 sm:flex">
          <span>Search developers, projects, skills, messages, and pages</span>
          <span className="flex items-center gap-2"><span><ArrowUp size={11} className="inline" /> <ArrowDown size={11} className="inline" /> navigate</span><span>↵ open</span></span>
        </div>
      </motion.div>
    </>
  );
};

export const GlobalSearchTrigger = ({ search, refs, variant = 'desktop', compact = false }) => {
  const { desktopRef, mobileRef, desktopInputRef, mobileInputRef } = refs;
  const searchState = search;

  if (variant === 'mobile') {
    return (
      <div ref={mobileRef} className="relative md:hidden">
        <button
          type="button"
          onClick={searchState.openSearch}
          aria-label="Search DevConnect"
          aria-expanded={searchState.open}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Search size={20} />
        </button>
        <AnimatePresence>{searchState.open && <SearchPanel search={searchState} inputRef={mobileInputRef} mobile />}</AnimatePresence>
      </div>
    );
  }

  return (
    <div ref={desktopRef} className={`relative hidden shrink-0 md:block ${compact ? 'w-48 xl:w-64' : 'w-[clamp(300px,40vw,560px)]'}`}>
      <div className={`flex h-10 items-center gap-2.5 rounded-xl border border-transparent bg-slate-100 px-3.5 text-sm text-slate-600 transition-colors focus-within:border-brand/30 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-light dark:bg-slate-800 dark:text-slate-200 dark:focus-within:border-cyan-400/40 dark:focus-within:bg-slate-900 dark:focus-within:ring-cyan-400/10 ${
        searchState.open ? 'border-brand/30 bg-white ring-4 ring-brand-light dark:border-cyan-400/30 dark:bg-slate-900 dark:ring-cyan-400/10' : 'hover:bg-slate-200 dark:hover:bg-slate-700'
      }`}>
        <Search size={17} className="shrink-0 text-slate-400 dark:text-slate-500" />
        <input
          ref={desktopInputRef}
          value={searchState.query}
          onFocus={searchState.openSearch}
          onChange={(event) => searchState.updateQuery(event.target.value)}
          onKeyDown={searchState.handleResultKeyDown}
          maxLength={100}
          placeholder={compact ? 'Search DevConnect...' : 'Search developers, projects, skills...'}
          aria-label="Search DevConnect"
          aria-expanded={searchState.open}
          aria-controls="global-search-results"
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {searchState.query && (
          <button type="button" onClick={() => searchState.updateQuery('')} aria-label="Clear search" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100">
            <X size={14} />
          </button>
        )}
        <kbd className="hidden shrink-0 whitespace-nowrap rounded border border-slate-300/70 bg-white px-1.5 font-mono text-[10px] text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-500 xl:inline">Ctrl K</kbd>
      </div>
      <AnimatePresence>{searchState.open && <SearchPanel search={searchState} />}</AnimatePresence>
    </div>
  );
};
