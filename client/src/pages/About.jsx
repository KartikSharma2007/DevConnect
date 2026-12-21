import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  Handshake,
  Layers3,
  Lightbulb,
  Rocket,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { BrandMark, Logo } from '../layouts/Navbar';

const principles = [
  {
    icon: UsersRound,
    title: 'People before profiles',
    description: 'Good collaboration starts with understanding the people behind the skills: what they enjoy building, how they work, and what they want to learn.',
  },
  {
    icon: Layers3,
    title: 'Make the work visible',
    description: 'Clear roles, skills, availability, and project expectations help teammates find a meaningful fit before they commit.',
  },
  {
    icon: Lightbulb,
    title: 'Keep learning together',
    description: 'A project can be more than a finished feature. It can be a place to share knowledge, build confidence, and grow as a developer.',
  },
];

const approach = [
  { number: '01', title: 'Bring your strengths', text: 'Show the technologies you know, the roles you enjoy, and the kind of collaboration you are looking for.' },
  { number: '02', title: 'Find a shared direction', text: 'Explore developers and projects where your skills, interests, and availability can work well together.' },
  { number: '03', title: 'Build something real', text: 'Connect, plan the work, and turn an idea into a project you can learn from and share.' },
];

const HeroBrandMark = ({ reduceMotion }) => {
  const [flipped, setFlipped] = useState(false);

  const handlePointerEnter = (event) => {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    setFlipped(true);
  };

  return (
    <div
      className="relative [perspective:900px]"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={() => setFlipped(false)}
    >
      <motion.div
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0, rotateX: flipped ? 5 : 0, scale: flipped ? 1.06 : 1 }}
        transition={{ type: 'spring', stiffness: 170, damping: 17, mass: 0.7 }}
        style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
        className="relative h-20 w-20 sm:h-24 sm:w-24"
      >
        <div
          className="absolute inset-0"
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          <BrandMark className="h-full w-full" roundedClass="rounded-3xl" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-3xl border border-white/40 bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-400 shadow-[inset_0_1px_1px_rgba(255,255,255,.55),0_18px_38px_rgba(34,211,238,.3)]"
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          <span className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,.35)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.35)_1px,transparent_1px)] [background-size:14px_14px]" />
          <svg viewBox="0 0 48 48" fill="none" className="relative h-12 w-12 drop-shadow-[0_3px_8px_rgba(15,23,42,.35)] sm:h-14 sm:w-14">
            <path d="M24 13 12 33h24L24 13Z" stroke="white" strokeWidth="2" strokeLinejoin="round" />
            <path d="M24 17v7m-6 7 4-2.5m8 2.5-4-2.5" stroke="#CFFAFE" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="13" r="4" fill="white" />
            <circle cx="12" cy="33" r="4" fill="white" />
            <circle cx="36" cy="33" r="4" fill="white" />
            <circle cx="24" cy="27" r="4.5" fill="#22D3EE" stroke="white" strokeWidth="1.5" />
            <circle cx="24" cy="27" r="1.5" fill="#1E3A8A" />
          </svg>
          <span className="absolute bottom-2.5 whitespace-nowrap px-2 font-mono text-[7px] font-black tracking-[.08em] text-white sm:bottom-3 sm:text-[8px]">BUILD TOGETHER</span>
        </div>
      </motion.div>
    </div>
  );
};

const About = () => {
  const reduceMotion = useReducedMotion();
  const reveal = (delay = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 22 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.18 },
    transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <div className="dc-fresh min-h-screen overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 sm:px-8 sm:py-5">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-4" aria-label="About page">
          <Link to="/contact" className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-brand dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-cyan-300 sm:px-3 sm:text-sm">Contact</Link>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3 py-2.5 text-xs font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-brand-dark dark:bg-cyan-300 dark:text-slate-950 dark:hover:bg-cyan-200 sm:gap-2 sm:px-4 sm:text-sm">
            <span className="sm:hidden">Explore</span>
            <span className="hidden sm:inline">Explore DevConnect</span>
            <ArrowRight size={15} />
          </Link>
        </nav>
      </header>

      <main>
        <section className="relative isolate mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 sm:gap-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pb-28 lg:pt-20">
          <div className="pointer-events-none absolute -left-44 top-0 -z-10 h-96 w-96 rounded-full bg-cyan-100/70 blur-3xl dark:bg-cyan-400/10" />
          <div className="pointer-events-none absolute right-0 top-16 -z-10 h-80 w-80 rounded-full bg-violet-100/80 blur-3xl dark:bg-violet-400/10" />
          <motion.div {...reveal()}>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-white/80 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-brand-dark shadow-sm dark:border-cyan-300/20 dark:bg-slate-900/80 dark:text-cyan-300 sm:text-xs">
              <Sparkles size={14} /> About DevConnect
            </span>
            <h1 className="mt-5 max-w-2xl text-[2.45rem] font-extrabold leading-[1.04] tracking-[-.045em] text-slate-950 dark:text-white sm:mt-6 sm:text-5xl lg:text-6xl">
              Great things happen when developers <span className="bg-gradient-to-r from-brand to-violet-600 bg-clip-text text-transparent">build together.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-slate-600 dark:text-slate-300 sm:mt-6 sm:text-lg sm:leading-8">
              DevConnect helps developers find collaborators, discover projects, and turn shared skills into work they are proud to build.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row">
              <Link to="/register" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-lg shadow-brand/20 transition hover:-translate-y-0.5 hover:bg-brand-dark sm:w-auto">
                Find your people <ArrowRight size={16} />
              </Link>
              <Link to="/contact" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                Get in touch
              </Link>
            </div>
          </motion.div>

          <motion.div {...reveal(0.12)} className="relative mx-auto w-full max-w-lg [perspective:1200px]">
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, -8, 0], rotate: [0, 1.2, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="relative rounded-[1.75rem] border border-white/80 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 shadow-[0_35px_90px_-28px_rgba(15,23,42,.55)] sm:rounded-[2rem] sm:p-6 lg:p-8"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <div className="absolute inset-0 overflow-hidden rounded-[1.75rem] sm:rounded-[2rem]" aria-hidden>
                <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-cyan-300/20" />
                <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full border border-violet-300/20" />
                <div className="absolute bottom-0 left-0 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl" />
                <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.16)_1px,transparent_1px)] [background-size:34px_34px]" />
              </div>
              <div className="relative" style={{ transform: 'translateZ(35px)' }}>
                <div className="flex items-center justify-between">
                  <span className="min-w-0 truncate font-mono text-[9px] font-semibold tracking-[.12em] text-cyan-200 sm:text-xs sm:tracking-[.2em]">A BETTER WAY TO BUILD</span>
                  <Compass className="ml-3 shrink-0 text-cyan-200" size={18} />
                </div>
                <div className="mt-8 flex items-center justify-center sm:mt-10 lg:mt-12">
                  <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-cyan-200/20 bg-white/[.04] shadow-[inset_0_0_45px_rgba(34,211,238,.1)] sm:h-52 sm:w-52 lg:h-56 lg:w-56">
                    <div className="absolute inset-4 rounded-full border border-dashed border-white/20" />
                    <div className="absolute inset-10 rounded-full border border-violet-200/20" />
                    <motion.div
                      animate={reduceMotion ? undefined : { rotate: 360 }}
                      transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                      className="absolute inset-0"
                    >
                      <span className="absolute left-1/2 top-1 -translate-x-1/2 rounded-xl border border-cyan-100/20 bg-slate-800 p-3 text-cyan-200 shadow-xl"><Rocket size={19} /></span>
                      <span className="absolute bottom-5 left-2 rounded-xl border border-violet-100/20 bg-slate-800 p-3 text-violet-200 shadow-xl"><Handshake size={19} /></span>
                      <span className="absolute bottom-5 right-2 rounded-xl border border-emerald-100/20 bg-slate-800 p-3 text-emerald-200 shadow-xl"><UsersRound size={19} /></span>
                    </motion.div>
                    <HeroBrandMark reduceMotion={reduceMotion} />
                  </div>
                </div>
                <div className="mt-7 flex flex-col items-start gap-3 border-t border-white/10 pt-4 sm:mt-9 sm:flex-row sm:items-center sm:justify-between sm:pt-5">
                  <p className="text-sm font-semibold text-white sm:text-base">Skills meet opportunity.</p>
                  <span className="rounded-full bg-emerald-300/10 px-3 py-1 text-xs font-semibold text-emerald-200">Made for makers</span>
                </div>
              </div>
            </motion.div>
            <motion.div {...reveal(0.28)} className="absolute -left-10 top-10 hidden items-center gap-2 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 lg:flex">
              <span className="rounded-xl bg-brand-light p-2 text-brand dark:bg-cyan-300/10 dark:text-cyan-300"><UsersRound size={17} /></span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100">Find your team</span>
            </motion.div>
            <motion.div {...reveal(0.35)} className="absolute -right-8 bottom-12 hidden items-center gap-2 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 lg:flex">
              <span className="rounded-xl bg-violet-50 p-2 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300"><Rocket size={17} /></span>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100">Ship something real</span>
            </motion.div>
          </motion.div>
        </section>

        <section className="relative overflow-hidden border-y border-slate-100 bg-gradient-to-b from-slate-50 to-white py-14 dark:border-slate-800 dark:from-slate-950 dark:to-slate-900 sm:py-20 lg:py-24">
          <div className="pointer-events-none absolute -right-20 top-0 h-72 w-72 rounded-full bg-cyan-100/50 blur-3xl dark:bg-cyan-400/5" />
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <motion.div {...reveal()} className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-brand shadow-sm dark:border-cyan-300/20 dark:bg-slate-900 dark:text-cyan-300 sm:text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" /> Why we are here
              </span>
              <h2 className="mt-4 text-[1.8rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-4xl">Make collaboration easier to start.</h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">Finding the right teammates should not be the hardest part of building. DevConnect brings people, projects, and practical expectations into one place.</p>
            </motion.div>
            <div className="relative mt-8 grid gap-4 sm:mt-12 md:grid-cols-3 md:gap-5">
              {principles.map(({ icon: Icon, title, description }, index) => (
                <motion.article
                  key={title}
                  {...reveal(index * 0.08)}
                  whileHover={reduceMotion ? undefined : { y: -5, rotateX: 2 }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="group relative overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-white p-5 shadow-[0_12px_35px_-28px_rgba(15,23,42,.4)] transition-shadow duration-300 hover:border-brand/30 hover:shadow-[0_24px_50px_-30px_rgba(29,78,216,.35)] dark:border-slate-700 dark:bg-slate-900 dark:hover:border-cyan-400/40 sm:p-7"
                >
                  <span aria-hidden="true" className="absolute -right-1 top-0 text-6xl font-black tracking-[-.08em] text-slate-50 transition-colors group-hover:text-brand/10 dark:text-slate-800 dark:group-hover:text-cyan-300/10">0{index + 1}</span>
                  <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-cyan-50 text-brand shadow-sm ring-1 ring-brand/10 transition duration-300 group-hover:-rotate-6 group-hover:scale-105 dark:from-cyan-300/15 dark:to-cyan-300/5 dark:text-cyan-300 dark:ring-cyan-300/15">
                    <Icon size={21} />
                  </span>
                  <h3 className="relative mt-5 text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h3>
                  <p className="relative mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20 lg:py-24">
          <div className="grid items-start gap-8 md:grid-cols-[.8fr_1.2fr] md:gap-12 lg:gap-20">
            <motion.div {...reveal()} className="relative rounded-[1.75rem] border border-slate-200 bg-gradient-to-br from-white via-white to-cyan-50/70 p-5 shadow-sm dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 sm:p-7">
              <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-brand dark:text-cyan-300 sm:text-xs">
                <Sparkles size={14} /> From idea to impact
              </span>
              <h2 className="mt-3 text-[1.8rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-4xl">A little structure can unlock a lot of creativity.</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">We are building a welcoming space where developers can find a direction, meet collaborators, and keep moving forward together.</p>
              <div className="mt-6 flex items-center gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-700">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-cyan-200"><Rocket size={17} /></span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-sm">From first connection to finished work</span>
              </div>
            </motion.div>
            <div className="relative space-y-3 sm:space-y-4">
              {approach.map((item, index) => (
                <motion.article
                  key={item.number}
                  {...reveal(index * 0.08)}
                  whileHover={reduceMotion ? undefined : { x: 4 }}
                  className="group flex gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_-20px_rgba(15,23,42,.45)] transition duration-300 hover:border-brand/30 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:hover:border-cyan-400/40 sm:gap-5 sm:p-6"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950 font-mono text-xs font-bold text-cyan-200 shadow-md transition duration-300 group-hover:rotate-3 group-hover:bg-brand sm:h-12 sm:w-12 sm:text-sm">{item.number}</span>
                  <div>
                    <h3 className="font-bold tracking-tight text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.text}</p>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="relative isolate mx-4 mb-14 max-w-7xl overflow-hidden rounded-[1.75rem] border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-5 py-10 text-center text-white shadow-[0_30px_75px_-40px_rgba(15,23,42,.75)] dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950 sm:mx-8 sm:mb-20 sm:rounded-[2rem] sm:px-10 sm:py-16 lg:mx-auto">
          <div className="pointer-events-none absolute -right-20 -top-32 -z-10 h-72 w-72 rounded-full border border-cyan-200/20" />
          <div className="pointer-events-none absolute -bottom-36 -left-20 -z-10 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 -z-10 opacity-10 [background-image:linear-gradient(rgba(255,255,255,.25)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.25)_1px,transparent_1px)] [background-size:32px_32px]" />
          <motion.div {...reveal()} className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3.5 py-2 text-[10px] font-bold uppercase tracking-[.16em] text-cyan-100 sm:text-xs">
              <Sparkles size={14} /> Build what's next
            </span>
            <h2 className="mt-5 text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">Your next great project starts with a connection.</h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">Bring an idea, a skill, or simply the curiosity to build something new.</p>
            <Link to="/register" className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/25 transition hover:-translate-y-0.5 hover:bg-cyan-200 sm:w-auto">
              Join DevConnect <ArrowRight size={16} />
            </Link>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-slate-200 px-5 py-7 dark:border-slate-800 dark:bg-slate-950 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400 sm:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} DevConnect. Built for people who build.</p>
          <div className="flex gap-5"><Link to="/" className="hover:text-brand dark:hover:text-cyan-300">Home</Link><Link to="/contact" className="hover:text-brand dark:hover:text-cyan-300">Contact</Link></div>
        </div>
      </footer>
    </div>
  );
};

export default About;
