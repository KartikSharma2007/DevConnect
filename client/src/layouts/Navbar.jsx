import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import { fetchProfile } from '../store/slices/profileSlice';
import { useAppearance } from '../context/AppearanceContext';
import { addToast } from '../components/Toast';
import {
  LayoutDashboard,
  Users,
  FolderGit2,
  MessageSquare,
  Bell,
  Settings,
  Info,
  Mail,
  ShieldCheck,
  House,
  X,
  Plus,
  ArrowRight,
  Rocket,
  ChevronDown,
  Moon,
} from 'lucide-react';
import { GlobalSearchTrigger, useGlobalSearch } from '../components/search/GlobalSearch';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

// Public home page sections (visitors only)
const GUEST_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
];

const initials = (user) => {
  if (!user) return 'U';
  if (user.first_name) return user.first_name[0].toUpperCase();
  if (user.username) return user.username[0].toUpperCase();
  return 'U';
};

const displayName = (user) => {
  if (!user) return '';
  const full = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return full || user.username;
};

const isActivePath = (pathname, item) =>
  item.exact ? pathname === item.to || pathname === '/home' : pathname.startsWith(item.to);

/* Bold three-bar menu icon */
export const HamburgerIcon = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
    <rect x="3" y="4.6" width="18" height="3" rx="1.5" fill="currentColor" />
    <rect x="3" y="10.5" width="18" height="3" rx="1.5" fill="currentColor" />
    <rect x="3" y="16.4" width="18" height="3" rx="1.5" fill="currentColor" />
  </svg>
);

export const BrandMark = ({ className = 'h-9 w-9', onDark = false, roundedClass = 'rounded-[12px]' }) => (
  <span className={`relative flex ${className} shrink-0 items-center justify-center overflow-hidden ${roundedClass} ${
    onDark
      ? 'bg-white/10 shadow-sm ring-1 ring-white/20'
      : 'bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 shadow-md shadow-indigo-950/20 ring-1 ring-slate-900/10'
  }`}>
    <span className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-cyan-300/20 blur-md" aria-hidden="true" />
    <svg viewBox="0 0 36 36" fill="none" className="relative h-[82%] w-[82%]" aria-hidden="true" focusable="false">
    <path d="m14 10.5-6 7.5 6 7.5" stroke="#E0F2FE" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="m22 10.5 6 7.5-6 7.5" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18 12.5c.8 3.2 1.8 4.3 5 5.5-3.2 1.2-4.2 2.3-5 5.5-.8-3.2-1.8-4.3-5-5.5 3.2-1.2 4.2-2.3 5-5.5Z" fill="#22D3EE" stroke="#CFFAFE" strokeWidth="1" strokeLinejoin="round" />
    <path d="m27.5 6.8.55 1.65 1.65.55-1.65.55-.55 1.65-.55-1.65-1.65-.55 1.65-.55.55-1.65Z" fill="white" />
    </svg>
  </span>
);

export const Logo = ({ compact = false, onDark = false, collapseWord = false }) => (
  <Link to="/" className="group flex items-center gap-2.5" aria-label="DevConnect home">
    <BrandMark onDark={onDark} className="h-9 w-9 transition duration-300 group-hover:-rotate-3 group-hover:scale-105" />
    {!compact && (
      <span className={`${collapseWord ? 'hidden lg:inline' : ''} text-[17px] font-extrabold tracking-[-0.045em] ${onDark ? 'text-white' : 'text-slate-950 dark:text-white'}`}>
        Dev<span className={onDark ? 'text-[#2CC9DC]' : 'text-brand'}>Connect</span>
      </span>
    )}
  </Link>
);

const Avatar = ({ user, profile, size = 'h-9 w-9', text = 'text-sm' }) => {
  const src = profile?.avatar || user?.profile_photo;
  return src ? (
    <img src={src} alt="" className={`${size} shrink-0 rounded-full object-cover ring-2 ring-white`} />
  ) : (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark ${text} font-semibold text-white ring-2 ring-white`}>
      {initials(user)}
    </span>
  );
};

const Badge = ({ count, className = '' }) =>
  count > 0 ? (
    <span className={`flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-white ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

/* Drawer animation: panel slides, content staggers in, X spins */
const drawerRoot = { closed: {}, open: {} };
const drawerBackdrop = {
  closed: { opacity: 0, transition: { duration: 0.25 } },
  open: { opacity: 1, transition: { duration: 0.25 } },
};
const drawerPanel = {
  closed: { x: '100%', transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
  open: { x: 0, transition: { type: 'spring', damping: 34, stiffness: 320, staggerChildren: 0.04, delayChildren: 0.08 } },
};
const drawerItem = {
  closed: { opacity: 0, x: 28, transition: { duration: 0.12 } },
  open: { opacity: 1, x: 0, transition: { type: 'spring', damping: 26, stiffness: 320 } },
};
const drawerClose = {
  closed: { rotate: 90, opacity: 0, scale: 0.6, transition: { duration: 0.18 } },
  open: { rotate: 0, opacity: 1, scale: 1, transition: { type: 'spring', damping: 14, stiffness: 260, delay: 0.1 } },
};

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

const Navbar = ({ sidebarOpen = true, onToggleSidebar = () => {} }) => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const profile = useSelector((state) => state.profile.profile);
  const { unreadCount, messageUnreadCount } = useSelector((state) => state.notification);
  const dispatch = useDispatch();
  const location = useLocation();
  const { settings: appearanceSettings, updateSetting: updateAppearanceSetting } = useAppearance();
  const isHome = location.pathname === '/' || location.pathname === '/home';
  const isDarkMode = appearanceSettings.theme === 'dark' || (
    appearanceSettings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false); // mobile menu drawer (members) / menu (visitors)
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);
  const globalSearch = useGlobalSearch(isAuthenticated, isAuthenticated || isHome, user?.id);

  const handleThemeToggle = async () => {
    const result = await updateAppearanceSetting('theme', isDarkMode ? 'light' : 'dark');
    if (!result.success) {
      addToast({ verb: 'system', description: result.error || 'Could not save your theme preference.' });
    }
  };

  useEffect(() => {
    if (isAuthenticated && !profile) dispatch(fetchProfile());
  }, [dispatch, isAuthenticated, profile]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    setSheetOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock page scroll while the mobile sheet is open
  useEffect(() => {
    document.body.style.overflow = sheetOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sheetOpen]);

  /* ============================ VISITORS ============================ */
  if (!isAuthenticated) {
    // Auth pages bring their own layout; the public nav only lives on the landing page
    if (!isHome) return null;
    return (
      <>
        <header className="dc-fresh fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
          <div className={`mx-auto flex h-14 max-w-content items-center justify-between rounded-2xl border px-3 pl-4 transition-all md:h-16 md:px-4 ${
            scrolled ? 'border-slate-200 bg-white/90 shadow-card-hover backdrop-blur-xl' : 'border-transparent bg-transparent'
          }`}>
            <Logo />
            <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
              {GUEST_LINKS.map((l) => (
                <a key={l.href} href={l.href} className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="hidden items-center gap-2 md:flex">
              <GlobalSearchTrigger search={globalSearch.state} refs={globalSearch.refs} variant="desktop" compact />
              <Link to="/login" className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Sign in</Link>
              <Link to="/register" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">
                Get started <ArrowRight size={15} />
              </Link>
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <GlobalSearchTrigger search={globalSearch.state} refs={globalSearch.refs} variant="mobile" />
              <Link to="/register" className="rounded-xl bg-slate-900 px-3.5 py-2 text-[13px] font-semibold text-white">Join free</Link>
              <button type="button" onClick={() => setSheetOpen(true)} aria-label="Open menu" className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700">
                <HamburgerIcon size={20} />
              </button>
            </div>
          </div>
        </header>

        <AnimatePresence>
          {sheetOpen && (
            <div className="dc-fresh fixed inset-0 z-[90] md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
              <motion.button type="button" aria-label="Close menu" className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheetOpen(false)} />
              <motion.div
                initial={{ y: '-100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                className="absolute inset-x-0 top-0 rounded-b-3xl bg-white p-4 pb-6 shadow-2xl"
              >
                <div className="flex h-12 items-center justify-between px-1">
                  <Logo />
                  <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><X size={19} /></button>
                </div>
                <nav className="mt-3 grid gap-1">
                  {GUEST_LINKS.map((l) => (
                    <a key={l.href} href={l.href} onClick={() => setSheetOpen(false)} className="flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-semibold text-slate-800 active:bg-slate-100">
                      {l.label} <ArrowRight size={16} className="text-slate-300" />
                    </a>
                  ))}
                </nav>
                <div className="mt-3 grid gap-2.5" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <Link to="/login" className="flex h-12 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-800">Sign in</Link>
                  <Link to="/register" className="flex h-12 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white">Create account</Link>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </>
    );
  }

  /* ============================ MEMBERS ============================= */
  // Mobile drawer: every destination lives here (opened with the three-dot button)
  const drawerLinks = [
    { to: '/', label: 'Home', icon: House, exact: true },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/developers', label: 'Developers', icon: Users },
    { to: '/projects', label: 'Projects', icon: FolderGit2 },
    { to: '/messages', label: 'Messages', icon: MessageSquare, count: messageUnreadCount },
    { to: '/notifications', label: 'Notifications', icon: Bell, count: unreadCount },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/about', label: 'About Us', icon: Info },
    { to: '/contact', label: 'Contact Us', icon: Mail },
    ...(user?.is_staff ? [{ to: '/admin', label: 'Admin panel', icon: ShieldCheck }] : []),
  ];

  // Desktop sidebar navigation (mobile-only destinations stay in drawerLinks)
  const sideLinks = [
    { to: '/', label: 'Home', icon: House, exact: true },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/developers', label: 'Developers', icon: Users },
    { to: '/projects', label: 'Projects', icon: FolderGit2 },
    { to: '/messages', label: 'Messages', icon: MessageSquare, count: messageUnreadCount },
    { to: '/notifications', label: 'Notifications', icon: Bell, count: unreadCount },
    { to: '/about', label: 'About Us', icon: Info },
    { to: '/contact', label: 'Contact Us', icon: Mail },
    ...(user?.is_staff ? [{ to: '/admin', label: 'Admin panel', icon: ShieldCheck }] : []),
  ];

  return (
    <>
      {/* ---------- Desktop: left sidebar (icon rail on tablets, full on laptops+) ---------- */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            key="sidebar"
            initial={{ x: '-115%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-115%', opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            className="dc-fresh fixed bottom-3 left-3 top-3 z-50 hidden w-[68px] flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-card-hover md:flex lg:w-[244px]"
            aria-label="Sidebar"
          >
            <div className="relative flex h-[84px] shrink-0 items-center justify-center px-3 lg:justify-start lg:px-5">
              <button
                type="button"
                onClick={onToggleSidebar}
                title="Close sidebar"
                aria-label="Close sidebar"
                className="group flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
              >
                <BrandMark className="h-9 w-9 transition duration-300 group-hover:-rotate-3 group-hover:scale-105" />
                <span className="hidden text-[17px] font-extrabold tracking-[-0.045em] text-slate-950 lg:inline">
                  Dev<span className="text-brand">Connect</span>
                </span>
              </button>
            </div>

            <nav className="relative flex-1 space-y-1 overflow-y-auto px-2.5 pb-2 lg:px-3" aria-label="Main">
              {sideLinks.map((item) => {
                const active = isActivePath(location.pathname, item);
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex h-11 items-center justify-center gap-3 rounded-2xl text-sm font-semibold transition-colors lg:justify-start lg:px-3.5 ${
                      active ? 'text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="side-pill"
                        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-brand to-brand-dark shadow-[0_10px_22px_-10px_rgba(8,166,184,0.9)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative flex shrink-0 items-center justify-center">
                      <Icon size={19} />
                      {item.count > 0 && (
                        <span className="absolute -right-2 -top-2 flex min-w-[17px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-[17px] text-white ring-2 ring-white lg:hidden">
                          {item.count > 99 ? '99+' : item.count}
                        </span>
                      )}
                    </span>
                    <span className="relative hidden flex-1 lg:inline">{item.label}</span>
                    {item.count > 0 && (
                      <span className="relative hidden min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold leading-5 text-white lg:flex">
                        {item.count > 99 ? '99+' : item.count}
                      </span>
                    )}
                  </NavLink>
                );
              })}

            </nav>

            {/* Community card */}
            <div className="relative mx-3 mb-3 hidden overflow-hidden rounded-3xl bg-brand-light p-4 lg:block">
              <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[radial-gradient(closest-side,rgba(8,166,184,0.28),transparent)]" />
              <div aria-hidden className="pointer-events-none absolute right-3 top-3 text-brand">
                <Rocket size={44} strokeWidth={1.5} className="-rotate-12" />
              </div>
              <p className="relative mt-9 text-[15px] font-extrabold leading-[1.15] tracking-tight text-slate-900">
                Build<br />Grow<br />Connect
              </p>
              <p className="relative mt-2 text-xs leading-snug text-slate-500">Together in the developer community.</p>
              <Link
                to="/projects"
                className="relative mt-3.5 inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Explore Projects <ArrowRight size={13} />
              </Link>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ---------- Desktop: top bar (search, alerts, account) ---------- */}
      <header className={`dc-fresh fixed right-0 top-0 z-40 hidden pr-6 pt-3 md:block ${sidebarOpen ? 'md:left-[92px] lg:left-[268px]' : 'pl-6 md:left-0'}`}>
        <div className={`flex h-14 items-center gap-4 rounded-2xl border bg-white/90 px-3 pl-3 backdrop-blur-xl transition-shadow ${
          scrolled ? 'border-slate-200 shadow-card-hover' : 'border-slate-200/80 shadow-card'
        }`}>
          {!sidebarOpen && (
            <>
              <button
                type="button"
                onClick={onToggleSidebar}
                aria-label="Open sidebar"
                title="Open sidebar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100"
              >
                <HamburgerIcon size={22} />
              </button>
              <Logo />
            </>
          )}
          <GlobalSearchTrigger search={globalSearch.state} refs={globalSearch.refs} variant="desktop" />

          <div className="flex-1" />

          <Link to="/notifications" aria-label="Notifications" className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
            <Bell size={21} />
            <Badge count={unreadCount} className="absolute -right-0.5 -top-0.5" />
          </Link>

          <div className="relative" ref={menuRef}>
            <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-label="Account menu" aria-expanded={menuOpen} className="flex items-center gap-1 rounded-full p-0.5 pr-1.5 transition-colors hover:bg-slate-100">
              <Avatar user={user} profile={profile} size="h-10 w-10" />
              <ChevronDown size={16} className={`text-slate-500 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-[calc(100%+10px)] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg2 dark:border-slate-700 dark:bg-slate-900"
                >
                  <Link to="/profile" className="flex items-center gap-3 border-b border-slate-100 p-4 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                    <Avatar user={user} profile={profile} size="h-11 w-11" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{displayName(user)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">View your profile</p>
                    </div>
                  </Link>
                  <div className="p-1.5">
                    <Link to="/projects/create" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><Plus size={16} /> New project</Link>
                    <Link to="/settings" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><Settings size={16} /> Settings</Link>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isDarkMode}
                      aria-label="Dark mode"
                      onClick={() => void handleThemeToggle()}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Moon size={16} />
                      <span className="flex-1">Dark mode</span>
                      <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${isDarkMode ? 'bg-brand' : 'bg-slate-200 dark:bg-slate-700'}`}>
                        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${isDarkMode ? 'translate-x-4' : 'translate-x-0'}`} />
                      </span>
                    </button>
                    {user?.is_staff && (
                      <Link to="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><ShieldCheck size={16} /> Admin panel</Link>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ---------- Mobile: slim top bar (three-dot button opens the menu) ---------- */}
      <header className="dc-fresh fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl md:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <GlobalSearchTrigger search={globalSearch.state} refs={globalSearch.refs} variant="mobile" />
          <Link to="/notifications" aria-label="Notifications" className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600">
            <Bell size={20} />
            <Badge count={unreadCount} className="absolute right-0 top-0.5" />
          </Link>
          <motion.button type="button" whileTap={{ scale: 0.88 }} onClick={() => setSheetOpen(true)} aria-label="Open menu" aria-expanded={sheetOpen} className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 active:bg-slate-100">
            <HamburgerIcon size={24} />
            {messageUnreadCount > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />}
          </motion.button>
        </div>
      </header>

      {/* ---------- Mobile: slide-in menu with every page ---------- */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            key="mobile-drawer"
            variants={drawerRoot}
            initial="closed"
            animate="open"
            exit="closed"
            className="dc-fresh fixed inset-0 z-[90] !max-h-none md:hidden"
            style={{ height: '100dvh' }}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <motion.button type="button" aria-label="Close menu" variants={drawerBackdrop} className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setSheetOpen(false)} />
            <motion.aside
              variants={drawerPanel}
              className="absolute inset-y-0 right-0 flex h-full w-[84%] max-w-[340px] flex-col bg-white shadow-2xl"
            >
              <motion.div variants={drawerItem} className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 pl-4 pr-3">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Menu</span>
                <motion.button
                  type="button"
                  variants={drawerClose}
                  whileTap={{ rotate: 90, scale: 0.85 }}
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:bg-slate-200"
                >
                  <X size={20} />
                </motion.button>
              </motion.div>

              <div className="flex-1 overflow-y-auto px-3 pb-3 pt-3">
                <motion.div variants={drawerItem}>
                  <Link to="/profile" className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 active:bg-slate-100">
                    <Avatar user={user} profile={profile} size="h-12 w-12" text="text-base" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold text-slate-900">{displayName(user)}</p>
                      <p className="text-xs text-slate-500">View your profile</p>
                    </div>
                    <ArrowRight size={16} className="text-slate-300" />
                  </Link>
                </motion.div>

                <motion.div variants={drawerItem} className="mt-3">
                  <Link to="/projects/create" className="flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white active:bg-slate-800">
                    <Plus size={17} className="text-brand" /> New project
                  </Link>
                </motion.div>

                <nav className="mt-3 grid gap-1" aria-label="Main">
                  {drawerLinks.map((item) => {
                    const active = isActivePath(location.pathname, item);
                    const Icon = item.icon;
                    return (
                      <motion.div key={item.to} variants={drawerItem}>
                        <Link
                          to={item.to}
                          className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold transition-colors ${active ? 'bg-brand-light text-brand-dark' : 'text-slate-700 active:bg-slate-100'}`}
                        >
                          <Icon size={19} className={active ? 'text-brand' : 'text-slate-400'} />
                          <span className="flex-1">{item.label}</span>
                          <Badge count={item.count} />
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>
              </div>

            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

    </>
  );
};

export default Navbar;