import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import { Logo } from '../layouts/Navbar';
import axiosInstance from '../utils/axios';

const SUPPORT_EMAIL = 'swaptttt@gmail.com';

const Contact = () => {
  const reduceMotion = useReducedMotion();
  const [submitted, setSubmitted] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(
      ['name', 'email', 'topic', 'message'].map((field) => [
        field,
        formData.get(field)?.toString().trim() || '',
      ]),
    );

    setIsSending(true);
    setSubmitted(false);
    setErrorMessage('');
    try {
      await axiosInstance.post('/contact/', payload);
      setSubmitted(true);
      form.reset();
    } catch (error) {
      const detail = error.response?.data?.detail;
      setErrorMessage(
        typeof detail === 'string'
          ? detail
          : 'We could not send your message right now. Please try again shortly.',
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="dc-fresh min-h-screen overflow-hidden bg-[#f7f9fc] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 sm:px-8 sm:py-5">
        <Logo />
        <Link to="/about" className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-brand dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-cyan-300 sm:text-sm">
          <ArrowLeft size={16} /> About us
        </Link>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-8 sm:pb-24 sm:pt-14">
        <motion.div
          aria-hidden="true"
          animate={reduceMotion ? undefined : { x: [0, 14, 0], y: [0, -12, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -right-36 top-0 h-96 w-96 rounded-full bg-violet-200/50 blur-3xl dark:bg-violet-400/10"
        />
        <motion.div
          aria-hidden="true"
          animate={reduceMotion ? undefined : { x: [0, -12, 0], y: [0, 10, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -left-40 top-48 h-80 w-80 rounded-full bg-cyan-200/50 blur-3xl dark:bg-cyan-400/10"
        />

        <section className="relative grid gap-8 sm:gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-14 xl:gap-20">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-w-0 flex-col justify-center lg:py-6"
          >
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/20 bg-white/90 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-brand-dark shadow-sm dark:border-cyan-300/20 dark:bg-slate-900/90 dark:text-cyan-300 sm:text-xs">
              <MessageCircle size={14} /> Contact DevConnect
            </span>
            <h1 className="mt-5 max-w-xl text-[2.45rem] font-extrabold leading-[1.04] tracking-[-.045em] text-slate-950 dark:text-white sm:mt-6 sm:text-5xl lg:text-6xl">
              Let’s make your next step <span className="bg-gradient-to-r from-brand to-violet-600 bg-clip-text text-transparent">a little easier.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-7 text-slate-600 dark:text-slate-300 sm:text-lg sm:leading-8">
              Have a question, spotted something that could be better, or want to tell us what you are building? We would love to hear from you.
            </p>

            <div className="mt-7 space-y-3 sm:mt-8">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white bg-white/90 p-3.5 shadow-[0_12px_34px_-28px_rgba(15,23,42,.45)] transition duration-300 hover:-translate-y-1 hover:border-brand/20 hover:shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:gap-4 sm:p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-light to-cyan-50 text-brand ring-1 ring-brand/10 dark:from-cyan-300/15 dark:to-cyan-300/5 dark:text-cyan-300 dark:ring-cyan-300/15 sm:h-12 sm:w-12"><Mail size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[.14em] text-slate-500 dark:text-slate-400 sm:text-xs">Email our team</span>
                  <span className="mt-1 block truncate text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">{SUPPORT_EMAIL}</span>
                </span>
                <ArrowRight size={17} className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand dark:group-hover:text-cyan-300" />
              </a>
              <div className="flex items-center gap-3 rounded-2xl border border-white bg-white/75 p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:gap-4 sm:p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-300 sm:h-12 sm:w-12"><Clock3 size={20} /></span>
                <span>
                  <span className="block text-[10px] font-bold uppercase tracking-[.14em] text-slate-500 dark:text-slate-400 sm:text-xs">A helpful tip</span>
                  <span className="mt-1 block text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">A little context helps us understand.</span>
                </span>
              </div>
            </div>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 18, rotateX: -8 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative mt-5 overflow-hidden rounded-[1.6rem] border border-white/10 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white shadow-[0_24px_60px_-34px_rgba(15,23,42,.7)] dark:border-slate-700 sm:mt-6 sm:p-6"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <div className="pointer-events-none absolute -right-12 -top-20 h-48 w-48 rounded-full border border-cyan-300/20" />
              <div className="pointer-events-none absolute inset-0 opacity-15 [background-image:linear-gradient(rgba(255,255,255,.2)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.2)_1px,transparent_1px)] [background-size:24px_24px]" />
              <div className="relative flex items-center gap-4">
                <motion.span
                  animate={reduceMotion ? undefined : { y: [0, -5, 0], rotate: [0, -5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-100/20 bg-cyan-200/10 text-cyan-200 shadow-[0_0_30px_rgba(34,211,238,.15)] sm:h-14 sm:w-14"
                >
                  <Send size={22} />
                </motion.span>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-[.17em] text-cyan-200">Ideas welcome</span>
                  <p className="mt-1 text-sm font-bold leading-5 text-white sm:text-base">Questions, feedback, and fresh ideas.</p>
                </div>
                <Sparkles className="ml-auto hidden shrink-0 text-violet-200 sm:block" size={19} />
              </div>
              <div className="relative mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-xs font-medium text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,.8)]" />
                Your message will be sent directly to our team.
              </div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18, rotateX: 3 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 [perspective:1200px]"
          >
            <div className="relative overflow-hidden rounded-[1.75rem] border border-white bg-white p-4 shadow-[0_30px_90px_-35px_rgba(15,23,42,.35)] dark:border-slate-700 dark:bg-slate-900 sm:rounded-[2rem] sm:p-7 lg:p-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-gradient-to-br from-cyan-100 to-violet-100 blur-2xl dark:from-cyan-400/10 dark:to-violet-400/10" />
              <div className="relative">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.15em] text-brand dark:bg-cyan-300/10 dark:text-cyan-300 sm:text-xs"><Sparkles size={13} /> Say hello</span>
                    <h2 className="mt-3 text-[1.65rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-3xl">Send us a message</h2>
                    <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-300">Send your message directly to our team. We’ll use your email address if we need to follow up.</p>
                  </div>
                  <motion.div
                    animate={reduceMotion ? undefined : { rotateY: [0, 12, 0], y: [0, -3, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                    className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-950 to-indigo-900 text-cyan-200 shadow-lg sm:flex"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    <Send size={22} />
                  </motion.div>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4 sm:mt-7 sm:space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Your name
                      <input name="name" required maxLength={100} autoComplete="name" placeholder="How should we address you?" className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800" />
                    </label>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Email address
                      <input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-normal text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800" />
                    </label>
                  </div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    What can we help with?
                    <select name="topic" defaultValue="General question" className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-normal text-slate-800 outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-800 dark:[color-scheme:dark]">
                      <option>General question</option>
                      <option>Account support</option>
                      <option>Feedback or idea</option>
                      <option>Report a problem</option>
                      <option>Partnership</option>
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Your message
                    <textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder="Tell us a little more…" className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm font-normal leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800" />
                  </label>
                  <motion.button
                    type="submit"
                    disabled={isSending}
                    whileHover={reduceMotion ? undefined : { y: -2 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-950 to-indigo-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition-shadow hover:shadow-xl hover:shadow-brand/20 disabled:cursor-not-allowed disabled:opacity-60 dark:from-brand-dark dark:to-indigo-900"
                  >
                    {isSending ? 'Sending...' : 'Send message'} <ArrowRight size={16} />
                  </motion.button>
                </form>

                {errorMessage && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-200">
                    {errorMessage} You can also email us at {SUPPORT_EMAIL}.
                  </p>
                )}

                {submitted && (
                  <motion.p initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-5 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                    Your message has been submitted to our team. We’ll follow up at the email address you provided.
                  </motion.p>
                )}
              </div>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 px-5 py-7 dark:border-slate-800 dark:bg-slate-950 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400 sm:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} DevConnect. We’re glad you’re here.</p>
          <Link to="/about" className="font-semibold hover:text-brand dark:hover:text-cyan-300">About us</Link>
        </div>
      </footer>
    </div>
  );
};

export default Contact;
