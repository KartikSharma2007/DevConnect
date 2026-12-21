import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Plus,
  Minus,
  Target,
  Users,
  MessageSquare,
  Braces,
  ShieldCheck,
  FolderGit2,
  ListChecks,
  UserPlus,
  Sparkles,
  Handshake,
  Rocket,
  GraduationCap,
  Briefcase,
  Laptop,
  LayoutDashboard,
  FolderPlus,
  Send,
  Clock,
  Zap,
  Layers,
  Bell,
  X,
  UserRound,
  CircleCheck,
  Wifi,
} from 'lucide-react';
import { GithubIcon } from '../../components/BrandIcons';
import { Logo } from '../../layouts/Navbar';
import NetworkGlobe from './NetworkGlobe';

/* ================================================================== */
/* Content                                                             */
/* ================================================================== */

// The match score in the app is the share of YOUR skills a developer also has.
const MY_SKILLS = ['react', 'node.js', 'mongodb', 'docker', 'git'];

const RAW_CANDIDATES = [
  { id: 'aarav', name: 'Aarav Khanna', role: 'Full-stack · MERN', status: 'Open to projects', tags: ['react', 'node.js', 'mongodb', 'docker', 'tailwind'], hue: 'from-brand to-brand-dark' },
  { id: 'kabir', name: 'Kabir Shah', role: 'Frontend · Accessibility', status: 'Open to projects', tags: ['react', 'typescript', 'git', 'node.js', 'tailwind'], hue: 'from-indigo-400 to-violet-600' },
  { id: 'meera', name: 'Meera Iyer', role: 'Backend · Django REST', status: 'Weekends only', tags: ['python', 'django', 'postgres', 'git', 'docker'], hue: 'from-amber-400 to-orange-500' },
];

const CANDIDATES = RAW_CANDIDATES.map((c) => {
  const shared = c.tags.filter((t) => MY_SKILLS.includes(t));
  return { ...c, shared, score: Math.round((shared.length / MY_SKILLS.length) * 100) };
}).sort((a, b) => b.score - a.score);

const STACK = ['React', 'Node.js', 'Django', 'Python', 'MongoDB', 'TypeScript', 'Docker', 'PostgreSQL', 'Redis', 'GraphQL', 'Tailwind', 'AWS', 'Next.js', 'Go', 'Rust', 'Flutter'];

const STEPS = [
  { icon: UserPlus, title: 'Build your profile', desc: 'Add skills with proficiency levels, availability, GitHub and portfolio links. A completeness meter shows what is missing.' },
  { icon: Sparkles, title: 'See your skill matches', desc: 'Each developer shows a match percentage: the share of your skills they also have, with the shared skills highlighted.' },
  { icon: Handshake, title: 'Connect and chat', desc: 'Send a request, open a real-time conversation and check the fit before you commit.' },
  { icon: Rocket, title: 'Ship together', desc: 'Open a project room, invite collaborators and run the work on a task board.' },
];

const PERSONAS = [
  { icon: GraduationCap, title: 'Students', desc: 'Find teammates for hackathons, class projects and a first open-source contribution.' },
  { icon: Laptop, title: 'Freelancers', desc: 'Fill the gaps in your stack on client work without hiring an agency.' },
  { icon: GithubIcon, title: 'Open-source maintainers', desc: 'Recruit contributors who already have the skills your backlog needs.' },
  { icon: Briefcase, title: 'Working professionals', desc: 'Build side projects and learn technology your day job never touches.' },
];

const FAQS = [
  { q: 'Is DevConnect free?', a: 'Yes. Creating a profile, browsing developers and projects, messaging and joining project rooms are all free.' },
  { q: 'How does the match score work?', a: 'Your match is the share of your skills that another developer also has. If you list 5 skills and they have 4 of them, the match is 80%. Shared skills are highlighted on their profile. Only skills count toward the score today.' },
  { q: 'I am a beginner. Is this for me?', a: 'Yes. Skills run from Beginner to Expert and every project states its own difficulty, so you can find work at your level and teammates who are happy to learn alongside you.' },
  { q: 'How much time will a project take?', a: 'Each project states its time commitment up front: casual (1–5 hours a week), part-time (5–15) or full-time (15+). You only join what fits your schedule.' },
  { q: 'Can I sign in with GitHub?', a: 'Yes. Use GitHub, or sign up with an email and password and link GitHub and your portfolio from your profile.' },
  { q: 'Who can see and edit my data?', a: 'Only you can edit your profile and only a project owner can edit or delete a project. Access is scoped to what each request needs.' },
];


/* ================================================================== */
/* 3D helpers                                                          */
/* ================================================================== */

// Tilts its children toward the pointer (mouse only, off for reduced motion).
const Tilt3D = ({ children, max = 7, className = '' }) => {
  const ref = useRef(null);
  const [style, setStyle] = useState({});

  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setStyle({ transform: `perspective(1200px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg)`, transition: 'transform 80ms linear' });
  };
  const reset = () => setStyle({ transform: 'perspective(1200px) rotateX(0deg) rotateY(0deg)', transition: 'transform 500ms cubic-bezier(.22,1,.36,1)' });

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={reset} style={{ transformStyle: 'preserve-3d', ...style }} className={className}>
      {children}
    </div>
  );
};

const DepthChip = ({ className = '', z = 70, delay = false, icon: Icon, children, tone = 'bg-white text-slate-800' }) => (
  <div className={`absolute hidden md:block ${className}`} style={{ transform: `translateZ(${z}px)` }}>
    <div className={`dc-float ${delay ? 'dc-float-delay' : ''} flex items-center gap-2 whitespace-nowrap rounded-2xl border border-slate-200 px-3.5 py-2.5 text-[13px] font-semibold shadow-lg2 ${tone}`}>
      <Icon size={15} className="text-brand" /> {children}
    </div>
  </div>
);

/* ================================================================== */
/* Extra content                                                       */
/* ================================================================== */

const NUMBERS = [
  { big: '1', label: 'number to check a fit: the share of your skills a developer has' },
  { big: '3', label: 'time commitments: casual, part-time or full-time' },
  { big: '4', label: 'skill levels, from Beginner to Expert' },
  { big: 'Free', label: 'to join, message and build' },
];

const SAMPLE_PROJECTS = [
  { title: 'Campus Events API', desc: 'REST backend for college event listings, RSVPs and reminders.', roles: ['Backend', 'DevOps'], stack: ['node.js', 'mongodb'], level: 'Intermediate', time: '5–15 hrs/week', team: ['AK', 'MI'], open: 2, hue: 'from-brand to-brand-dark' },
  { title: 'Open Recipe Hub', desc: 'Community recipe platform with search, tags and ingredient filters.', roles: ['Frontend', 'Designer'], stack: ['react', 'tailwind'], level: 'Beginner', time: '1–5 hrs/week', team: ['KS'], open: 3, hue: 'from-amber-400 to-orange-500' },
  { title: 'Bug Radar', desc: 'Dashboard that groups GitHub issues by severity and maintainer load.', roles: ['Full-stack', 'Data'], stack: ['python', 'django', 'react'], level: 'Advanced', time: '15+ hrs/week', team: ['MI', 'AK', 'KS'], open: 1, hue: 'from-indigo-400 to-violet-600' },
];

const COMPARE = [
  ['Hunting for teammates in random group chats', 'A match percentage based on the skills you share'],
  ['Guessing someone\u2019s real skill level', 'Skills with proficiency from Beginner to Expert'],
  ['Projects scattered across docs and chats', 'One room per project with roles and a task board'],
  ['Unclear time expectations', 'Casual, part-time or full-time stated up front'],
  ['Cold messages that go unanswered', 'Connection requests with real-time chat and read state'],
];

const SHOWCASE = [
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'alerts', label: 'Alerts', icon: Bell },
];

/* ================================================================== */
/* Hero: live match console                                            */
/* ================================================================== */

const Avatar = ({ c, size = 'h-11 w-11 text-sm' }) => (
  <span className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${c.hue} font-bold text-white ${size}`}>
    {c.name.split(' ').map((p) => p[0]).join('')}
  </span>
);

const MatchConsole = () => {
  const [activeId, setActiveId] = useState(CANDIDATES[0].id);
  const [sent, setSent] = useState(false);
  const active = CANDIDATES.find((c) => c.id === activeId);

  const pick = (id) => {
    setActiveId(id);
    setSent(false);
  };

  return (
    <div className="relative">
      <div className="absolute -inset-x-6 -inset-y-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand/20 via-sky-200/20 to-amber-200/30 blur-2xl" aria-hidden />
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg2">
        {/* Project being staffed */}
        <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3.5 dark:bg-white/5 sm:px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brand"><FolderGit2 size={17} /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900">Developers who share your skills</p>
            <p className="truncate text-xs text-slate-500">Your skills: {MY_SKILLS.join(', ')}</p>
          </div>
          <span className="hidden rounded-full bg-brand-light px-2.5 py-1 text-[11px] font-semibold text-brand-dark sm:inline">{MY_SKILLS.length} skills</span>
        </div>

        <div className="grid md:grid-cols-[1fr_1.05fr]">
          {/* Ranked candidates */}
          <div className="flex min-w-0 flex-col border-b border-slate-100 md:border-b-0 md:border-r">
          <ul className="divide-y divide-slate-100" role="tablist" aria-label="Ranked matches">
            {CANDIDATES.map((c) => {
              const on = c.id === activeId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => pick(c.id)}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors sm:px-5 ${on ? 'bg-brand-light/60 dark:bg-brand/15' : 'hover:bg-slate-50'}`}
                  >
                    <Avatar c={c} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-900">{c.name}</span>
                      <span className="block truncate text-xs text-slate-500">{c.role}</span>
                    </span>
                    <span className={`font-mono text-sm font-bold ${on ? 'text-brand-dark' : 'text-slate-500'}`}>{c.score}%</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-auto border-t border-slate-100 px-4 py-3 text-xs text-slate-400 sm:px-5">Sample data. Your matches use your own profile.</p>
          </div>

          {/* Why this score */}
          <div className="min-w-0 p-4 sm:p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={active.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-semibold text-slate-900">Why {active.score}%</p>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{active.status}</p>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {active.name.split(' ')[0]} has <span className="font-semibold text-slate-900">{active.shared.length} of your {MY_SKILLS.length} skills</span>.
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${active.score}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                </div>
                <p className="mt-4 text-xs text-slate-500">Skills in common</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MY_SKILLS.map((t) => {
                    const has = active.shared.includes(t);
                    return (
                      <span key={t} className={`rounded-md px-2 py-1 font-mono text-[11px] ${has ? 'bg-brand-light font-semibold text-brand-dark' : 'bg-slate-100 text-slate-400 line-through'}`}>#{t}</span>
                    );
                  })}
                </div>
                <p className="mt-3 text-[11px] text-slate-400">Match = shared skills ÷ your skills</p>
                <button
                  type="button"
                  onClick={() => setSent(true)}
                  disabled={sent}
                  className={`mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${sent ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-900 text-white hover:bg-brand-dark'}`}
                >
                  {sent ? <><Check size={16} /> Request sent to {active.name.split(' ')[0]}</> : <><Send size={15} /> Connect with {active.name.split(' ')[0]}</>}
                </button>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

const Hero = ({ isAuthenticated, name }) => (
  <section className={`relative isolate overflow-hidden ${isAuthenticated ? 'pb-14 pt-6 md:pb-20 md:pt-8' : 'pb-14 pt-28 md:pb-24 md:pt-40'}`}>
    {/* Background art: teal grid, colour glows and rings behind the match panel */}
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.20)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.20)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_80%_75%_at_55%_35%,#000_30%,transparent_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(8,166,184,0.35)_1.5px,transparent_1.5px)] bg-[size:44px_44px] bg-[position:22px_22px] [mask-image:radial-gradient(ellipse_60%_60%_at_80%_40%,#000_20%,transparent_100%)]" />
      <div className="absolute -right-24 -top-24 h-[560px] w-[560px] rounded-full bg-brand/30 blur-[110px] dark:bg-brand/25" />
      <div className="absolute -left-32 bottom-[-120px] h-[460px] w-[460px] rounded-full bg-amber-300/40 blur-[110px] dark:bg-amber-400/15" />
      <div className="absolute left-[38%] top-[8%] h-[320px] w-[320px] rounded-full bg-sky-300/30 blur-[100px] dark:bg-sky-400/10" />
      <svg className="absolute right-[-180px] top-1/2 hidden h-[860px] w-[860px] -translate-y-1/2 text-brand lg:block" viewBox="0 0 860 860" fill="none">
        <circle cx="430" cy="430" r="420" stroke="currentColor" strokeOpacity="0.22" />
        <circle cx="430" cy="430" r="320" stroke="currentColor" strokeOpacity="0.28" strokeDasharray="3 9" />
        <circle cx="430" cy="430" r="220" stroke="currentColor" strokeOpacity="0.30" />
        <circle cx="430" cy="430" r="120" stroke="currentColor" strokeOpacity="0.32" strokeDasharray="3 9" />
        <circle cx="430" cy="10" r="6" fill="currentColor" fillOpacity="0.6" />
        <circle cx="750" cy="430" r="5" fill="currentColor" fillOpacity="0.55" />
        <circle cx="210" cy="620" r="5" fill="currentColor" fillOpacity="0.5" />
      </svg>
    </div>
    <div className="mx-auto grid max-w-content grid-cols-1 items-center gap-12 px-4 sm:px-6 md:px-8 lg:grid-cols-[1.08fr_1fr] lg:gap-12">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] font-medium text-slate-600">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {isAuthenticated ? `Welcome back, ${name}` : 'Free for students, freelancers and maintainers'}
        </p>
        <h1 className="mt-5 text-balance text-[2.6rem] font-extrabold leading-[1.04] sm:leading-[1.06] tracking-[-0.035em] text-slate-900 sm:text-6xl lg:text-[3.3rem] xl:text-[3.9rem]">
          Find the developers who complete your stack.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
          DevConnect shows how many of your skills each developer shares, then gives you the chat, project rooms and task boards to build something together.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark">
                <LayoutDashboard size={18} /> Open dashboard
              </Link>
              <Link to="/projects/create" className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-[15px] font-semibold text-slate-800 transition-colors hover:border-slate-400">
                <FolderPlus size={18} /> Start a project
              </Link>
            </>
          ) : (
            <>
              <Link to="/register" className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark">
                Create your profile <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/developers" className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-[15px] font-semibold text-slate-800 transition-colors hover:border-slate-400">
                Browse developers
              </Link>
            </>
          )}
        </div>

        <ul className="mt-7 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          {['Skill match percentages', 'Real-time chat', 'Project rooms with roles', 'Built-in task boards'].map((t) => (
            <li key={t} className="flex items-center gap-2"><Check size={16} className="shrink-0 text-brand" /> {t}</li>
          ))}
        </ul>
      </div>

      <div className="min-w-0">
        <Tilt3D className="relative">
          <MatchConsole />
          <DepthChip className="-right-3 -top-7 lg:-right-8" z={80} icon={Zap}>New match: 80%</DepthChip>
          <DepthChip className="-bottom-12 left-8" z={60} delay icon={Bell} tone="bg-slate-900 !border-slate-700 text-white">Aarav accepted</DepthChip>
          <DepthChip className="-bottom-6 right-10" z={100} delay icon={CircleCheck}>Task done: CI pipeline</DepthChip>
        </Tilt3D>
      </div>
    </div>
  </section>
);

/* ================================================================== */
/* Sections                                                            */
/* ================================================================== */

const StackStrip = () => (
  <section className="border-y border-slate-200/80 bg-white">
    <div className="mx-auto max-w-content px-4 py-7 sm:px-6 md:px-8">
      <p className="text-center text-sm text-slate-500">Match on the tools you actually use</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-2">
        {STACK.map((s) => (
          <li key={s} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-600">{s}</li>
        ))}
      </ul>
    </div>
  </section>
);

const SectionHead = ({ title, subtitle, className = '' }) => (
  <div className={`max-w-2xl ${className}`}>
    <h2 className="text-3xl font-extrabold leading-[1.15] sm:leading-[1.15] tracking-[-0.03em] text-slate-900 sm:text-4xl md:text-[2.75rem]">{title}</h2>
    {subtitle && <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">{subtitle}</p>}
  </div>
);

const Features = () => (
  <section id="features" className="scroll-mt-24 bg-[#F7F9FB]">
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
      <SectionHead title="Everything between “hi” and “shipped”" subtitle="Find people, talk to them and run the project in one place, instead of stitching together chat servers and spreadsheets." />

      <div className="mt-10 grid gap-4 md:mt-14 md:grid-cols-6">
        {/* Matching */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 md:col-span-4 md:p-8">
          <Target size={22} className="text-brand" />
          <h3 className="mt-4 text-xl font-bold text-slate-900">Matching you can read</h3>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-slate-600">
            A match is the share of your skills that a developer also has. The shared skills are highlighted, so you can see why someone ranks first.
          </p>
          <div className="mt-6 space-y-3">
            {CANDIDATES.map((c) => (
              <div key={c.id} className="rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-slate-800">{c.name}</span>
                  <span className="font-mono text-lg font-bold text-slate-900">{c.score}%</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand" style={{ width: `${c.score}%` }} /></div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.shared.map((t) => <span key={t} className="rounded-md bg-brand-light px-2 py-1 font-mono text-[11px] font-semibold text-brand-dark">#{t}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat */}
        <div className="rounded-3xl bg-slate-900 p-6 text-white md:col-span-2 md:p-8">
          <MessageSquare size={22} className="text-brand" />
          <h3 className="mt-4 text-xl font-bold">Real-time chat</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-300">One-to-one messages over WebSockets with read state.</p>
          <div className="mt-6 space-y-2 text-[13px]">
            <p className="max-w-[88%] rounded-2xl rounded-bl-md bg-white/10 px-3.5 py-2.5">Still open to a backend project?</p>
            <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-white">Yes. What stack?</p>
          </div>
        </div>

        {[
          { icon: Users, title: 'A real network', desc: 'Connection requests, follows and a directory you can filter by skill, role and experience level.', span: 'md:col-span-2' },
          { icon: Braces, title: 'Profiles for developers', desc: 'Skills with proficiency, availability, GitHub and portfolio links.', span: 'md:col-span-2' },
          { icon: ShieldCheck, title: 'Safe by default', desc: 'Token auth, owner-only editing and the option to block users.', span: 'md:col-span-2' },
        ].map(({ icon: Icon, title, desc, span }) => (
          <div key={title} className={`rounded-3xl border border-slate-200 bg-white p-6 ${span}`}>
            <Icon size={22} className="text-brand" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{desc}</p>
          </div>
        ))}

        {/* Project board */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 md:col-span-6 md:p-8">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_1.4fr]">
            <div>
              <ListChecks size={22} className="text-brand" />
              <h3 className="mt-4 text-xl font-bold text-slate-900">Project rooms with task boards</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
                Post a project, review join requests, assign roles and move tasks from To do to Done while everyone watches progress.
              </p>
              <Link to="/projects" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark hover:underline">
                Browse open projects <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="grid gap-2.5 rounded-2xl bg-slate-50 p-3 text-xs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              {[
                ['To do', ['Design schema', 'Auth flow']],
                ['In progress', ['Events endpoint']],
                ['Done', ['Repo setup', 'CI pipeline']],
              ].map(([col, items]) => (
                <div key={col}>
                  <p className="mb-2 px-1 font-semibold text-slate-500">{col}</p>
                  <div className="space-y-2">
                    {items.map((t) => (
                      <p key={t} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-700">{t}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);


const Numbers = () => (
  <section className="bg-white">
    <div className="mx-auto grid max-w-content gap-px overflow-hidden px-4 py-12 sm:grid-cols-2 sm:px-6 md:px-8 lg:grid-cols-4">
      {NUMBERS.map((n) => (
        <div key={n.label} className="border-slate-200 py-5 sm:px-6 lg:border-l lg:first:border-l-0 lg:first:pl-0">
          <p className="text-5xl font-extrabold tracking-[-0.04em] text-slate-900">{n.big}</p>
          <p className="mt-2 max-w-[17rem] text-sm leading-relaxed text-slate-500">{n.label}</p>
        </div>
      ))}
    </div>
  </section>
);

const NetworkSection = () => (
  <section className="relative overflow-hidden bg-[#0B1220] text-white">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_50%,rgba(8,166,184,0.22),transparent_60%)]" aria-hidden />
    <div className="relative mx-auto grid max-w-content items-center gap-10 px-4 py-16 sm:px-6 md:px-8 md:py-24 lg:grid-cols-2 lg:gap-16">
      <div className="min-w-0">
        <h2 className="text-3xl font-extrabold leading-[1.15] tracking-[-0.03em] sm:text-4xl sm:leading-[1.15] md:text-[2.75rem]">A network you can actually explore</h2>
        <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300 sm:text-lg">
          Every dot is a developer and every line is a skill they share. Drag the globe to see how the community connects by technology.
        </p>
        <ul className="mt-8 space-y-5">
          {[
            [Layers, 'Browse by stack', 'Filter the directory by language, framework and role.'],
            [Wifi, 'See who is available', 'Online status and availability show who can reply now.'],
            [Handshake, 'Connect in one tap', 'Send a request, then move to chat once they accept.'],
          ].map(([Icon, title, desc]) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-brand"><Icon size={18} /></span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-slate-400">{desc}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link to="/developers" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark">
          Browse developers <ArrowRight size={16} />
        </Link>
      </div>
      <div className="mx-auto w-full max-w-[560px] min-w-0">
        <NetworkGlobe />
        <p className="mt-2 text-center text-xs text-slate-500">Illustration. Drag to rotate.</p>
      </div>
    </div>
  </section>
);

const ProjectCard = ({ p }) => (
  <Tilt3D max={6} className="h-full">
    <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${p.hue} text-white`}><FolderGit2 size={19} /></span>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">{p.open} open {p.open === 1 ? 'role' : 'roles'}</span>
      </div>
      <h3 className="mt-4 text-lg font-bold text-slate-900">{p.title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{p.desc}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {p.roles.map((r) => <span key={r} className="rounded-md bg-brand-light px-2 py-1 text-[11px] font-semibold text-brand-dark">{r}</span>)}
        {p.stack.map((t) => <span key={t} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600">#{t}</span>)}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><Clock size={13} /> {p.time}</span>
        <span className="font-semibold text-slate-700">{p.level}</span>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex -space-x-2">
          {p.team.map((t, i) => (
            <span key={t + i} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br text-[10px] font-bold text-white ${CANDIDATES[i % 3].hue}`}>{t}</span>
          ))}
        </div>
        <Link to="/projects" className="text-sm font-semibold text-brand-dark hover:underline">View project</Link>
      </div>
    </article>
  </Tilt3D>
);

const ProjectsShowcase = () => (
  <section className="bg-white">
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <SectionHead title="Projects looking for people like you" subtitle="Every project lists the roles it needs, the skill level and the weekly time commitment, so you know what you are joining." />
        <Link to="/projects" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-dark hover:underline">Browse all projects <ArrowUpRight size={15} /></Link>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3" style={{ perspective: '1400px' }}>
        {SAMPLE_PROJECTS.map((p) => <ProjectCard key={p.title} p={p} />)}
      </div>
      <p className="mt-4 text-xs text-slate-400">Sample projects for illustration.</p>
    </div>
  </section>
);

const ShowcasePanel = ({ id }) => {
  if (id === 'profile') {
    return (
      <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex items-center gap-4">
          <Avatar c={CANDIDATES[0]} size="h-16 w-16 text-xl" />
          <div>
            <p className="text-lg font-bold text-slate-900">Aarav Khanna</p>
            <p className="text-sm text-slate-500">Full-stack developer</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Open to projects</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[['React', 'Expert', 95], ['Node.js', 'Advanced', 80], ['MongoDB', 'Intermediate', 62], ['Docker', 'Beginner', 30]].map(([n, l, v]) => (
            <div key={n} className="rounded-2xl bg-slate-50 p-3.5">
              <div className="flex justify-between text-sm"><span className="font-semibold text-slate-800">{n}</span><span className="text-xs text-slate-500">{l}</span></div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand" style={{ width: `${v}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (id === 'chat') {
    return (
      <div className="mx-auto max-w-md space-y-2.5 text-sm">
        <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-2.5 text-slate-800">Hey! Saw your match on Campus Events API.</p>
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-white">Nice. I can take the auth and events endpoints.</p>
        <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-2.5 text-slate-800">Perfect. Sending you the room invite now.</p>
        <p className="text-right text-[11px] text-slate-400">Read just now</p>
      </div>
    );
  }
  return (
    <ul className="mx-auto max-w-md divide-y divide-slate-100 text-sm">
      {[[Users, 'Meera Iyer sent you a connection request', '2 min ago'], [FolderGit2, 'Your request to join Open Recipe Hub was accepted', '1 hour ago'], [ListChecks, 'A task was assigned to you: Events endpoint', 'Yesterday']].map(([Icon, t, when]) => (
        <li key={t} className="flex items-center gap-3 py-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-dark"><Icon size={16} /></span>
          <span className="flex-1 text-slate-800">{t}</span>
          <span className="shrink-0 text-xs text-slate-400">{when}</span>
        </li>
      ))}
    </ul>
  );
};

const AppShowcase = () => {
  const [tab, setTab] = useState('profile');
  return (
    <section className="bg-[#F7F9FB]">
      <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
        <SectionHead title="A look inside the app" subtitle="Profiles that show real skill levels, chat that shows who has read your message and alerts for everything that needs you." />
        <div className="mt-10 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
          <div className="flex gap-1 border-b border-slate-100 p-2" role="tablist">
            {SHOWCASE.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-semibold transition-colors sm:flex-none sm:px-6 ${tab === id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="min-h-[250px] p-5 sm:p-8">
              <ShowcasePanel id={tab} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

const Compare = () => (
  <section className="bg-white">
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
      <SectionHead title="Why not just use a group chat?" />
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 md:p-8">
          <h3 className="text-lg font-bold text-slate-500">Without DevConnect</h3>
          <ul className="mt-5 space-y-4">
            {COMPARE.map(([bad]) => (
              <li key={bad} className="flex gap-3 text-[15px] text-slate-500"><X size={18} className="mt-0.5 shrink-0 text-rose-400" /> {bad}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl bg-slate-900 p-6 text-white md:p-8">
          <h3 className="text-lg font-bold text-brand">With DevConnect</h3>
          <ul className="mt-5 space-y-4">
            {COMPARE.map(([, good]) => (
              <li key={good} className="flex gap-3 text-[15px] text-slate-200"><Check size={18} className="mt-0.5 shrink-0 text-brand" /> {good}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  </section>
);

const HowItWorks = () => (
  <section id="how-it-works" className="scroll-mt-24 bg-[#0B1220] text-white">
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
      <h2 className="max-w-2xl text-3xl font-extrabold leading-[1.15] sm:leading-[1.15] tracking-[-0.03em] sm:text-4xl md:text-[2.75rem]">From profile to first commit in four steps</h2>

      <ol className="relative mt-12 grid gap-0 md:mt-16 md:grid-cols-4 md:gap-6">
        {STEPS.map(({ icon: Icon, title, desc }, i) => (
          <li key={title} className="relative flex gap-5 pb-9 last:pb-0 md:block md:pb-0">
            {/* mobile rail */}
            {i < STEPS.length - 1 && <span className="absolute left-[21px] top-12 h-[calc(100%-2.5rem)] w-px bg-white/15 md:hidden" aria-hidden />}
            {/* desktop rail */}
            {i < STEPS.length - 1 && <span className="absolute left-12 right-[-1.5rem] top-[21px] hidden h-px bg-white/15 md:block" aria-hidden />}
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-[#0B1220] text-brand">
              <Icon size={19} />
            </span>
            <div className="md:mt-5">
              <p className="text-xs font-semibold text-brand">Step {i + 1}</p>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-400">{desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

const Personas = () => (
  <section className="bg-[#F7F9FB]">
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6 md:px-8 md:py-24">
      <SectionHead title="Built for people who build" />
      <div className="mt-10 grid border-t border-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        {PERSONAS.map(({ icon: Icon, title, desc }, i) => (
          <div key={title} className={`border-b border-slate-200 py-6 sm:pr-6 lg:border-b-0 ${i > 0 ? 'lg:border-l lg:pl-6' : ''}`}>
            <Icon size={22} className="text-brand" />
            <h3 className="mt-4 text-lg font-bold text-slate-900">{title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const FAQ = () => {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="scroll-mt-24 bg-white">
      <div className="mx-auto grid max-w-content gap-10 px-4 py-16 sm:px-6 md:px-8 md:py-24 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <SectionHead title="Questions, answered" subtitle="Anything else? Create an account and look around, it takes a minute." />
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((f, i) => {
            const on = open === i;
            return (
              <div key={f.q}>
                <button type="button" onClick={() => setOpen(on ? -1 : i)} aria-expanded={on} className="flex w-full items-center justify-between gap-4 py-5 text-left">
                  <span className="text-base font-semibold text-slate-900 sm:text-[17px]">{f.q}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-600">{on ? <Minus size={15} /> : <Plus size={15} />}</span>
                </button>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                      <p className="max-w-xl pb-5 text-[15px] leading-relaxed text-slate-600">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const FinalCTA = ({ isAuthenticated }) => (
  <section className="bg-white px-4 py-14 sm:px-6 md:px-8 md:py-20">
    <div className="mx-auto max-w-content overflow-hidden rounded-[2rem] bg-slate-900 px-6 py-12 text-center text-white sm:px-12 md:py-16">
      <h2 className="mx-auto max-w-2xl text-3xl font-extrabold leading-[1.15] sm:leading-[1.15] tracking-[-0.03em] sm:text-4xl md:text-5xl">
        {isAuthenticated ? 'Your next teammate is a message away.' : 'Your next teammate is already here.'}
      </h2>
      <p className="mx-auto mt-4 max-w-lg text-slate-300">
        {isAuthenticated ? 'Pick up where you left off, or start something new.' : 'Create a profile in a few minutes and see who matches.'}
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link to={isAuthenticated ? '/developers' : '/register'} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark sm:w-auto">
          {isAuthenticated ? 'Find developers' : 'Create your profile'} <ArrowRight size={17} />
        </Link>
        <Link to={isAuthenticated ? '/projects' : '/login'} className="inline-flex w-full items-center justify-center rounded-xl border border-white/25 px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto">
          {isAuthenticated ? 'Browse projects' : 'Sign in'}
        </Link>
      </div>
    </div>
  </section>
);

const Footer = ({ isAuthenticated }) => (
  <footer className="border-t border-slate-200 bg-white">
    <div className="mx-auto max-w-content px-4 py-12 sm:px-6 md:px-8">
      <div className="flex flex-col gap-10 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-slate-500">The developer network for finding people, projects and the stack you are missing.</p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Product</h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li><Link to="/developers" className="hover:text-brand">Developers</Link></li>
              <li><Link to="/projects" className="hover:text-brand">Projects</Link></li>
              <li><a href="#features" className="hover:text-brand">Features</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Account</h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              {isAuthenticated ? (
                <>
                  <li><Link to="/dashboard" className="hover:text-brand">Dashboard</Link></li>
                  <li><Link to="/profile" className="hover:text-brand">My profile</Link></li>
                  <li><Link to="/settings" className="hover:text-brand">Settings</Link></li>
                </>
              ) : (
                <>
                  <li><Link to="/login" className="hover:text-brand">Sign in</Link></li>
                  <li><Link to="/register" className="hover:text-brand">Create account</Link></li>
                </>
              )}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Learn more</h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li><a href="#how-it-works" className="hover:text-brand">How it works</a></li>
              <li><a href="#faq" className="hover:text-brand">FAQ</a></li>
              <li><Link to="/about" className="hover:text-brand">About us</Link></li>
              <li><Link to="/contact" className="hover:text-brand">Contact us</Link></li>
            </ul>
          </div>
        </div>
      </div>
      <p className="mt-10 border-t border-slate-100 pt-6 text-sm text-slate-400">© {new Date().getFullYear()} DevConnect</p>
    </div>
  </footer>
);

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */

const Home = () => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const name = user?.first_name || user?.username || 'developer';

  return (
    <div className="dc-fresh w-full min-w-0 overflow-x-clip bg-white text-slate-900">
      <Hero isAuthenticated={isAuthenticated} name={name} />
      <StackStrip />
      <Numbers />
      <Features />
      <NetworkSection />
      <ProjectsShowcase />
      <AppShowcase />
      <HowItWorks />
      <Compare />
      <Personas />
      <FAQ />
      <FinalCTA isAuthenticated={isAuthenticated} />
      <Footer isAuthenticated={isAuthenticated} />
    </div>
  );
};

export default Home;