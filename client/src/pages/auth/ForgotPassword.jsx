import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, ArrowLeft, ArrowRight, MailCheck, KeyRound, ShieldCheck, Inbox, AlertCircle, RefreshCw, ExternalLink } from 'lucide-react';
import { Logo } from '../../layouts/Navbar';
import { forgotPassword, clearError, clearSuccess } from '../../store/slices/authSlice';

const RESEND_SECONDS = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STEPS = [
  { icon: Mail, title: 'Enter your email', text: 'Use the address you signed up with.' },
  { icon: Inbox, title: 'Open the reset link', text: 'It arrives in a minute or two.' },
  { icon: KeyRound, title: 'Choose a new password', text: 'Then sign in as usual.' },
];

// Where "Open inbox" should go for the common providers
const inboxLink = (email) => {
  const domain = (email.split('@')[1] || '').toLowerCase();
  if (domain === 'gmail.com' || domain === 'googlemail.com') return { label: 'Open Gmail', href: 'https://mail.google.com/' };
  if (['outlook.com', 'hotmail.com', 'live.com', 'msn.com'].includes(domain)) return { label: 'Open Outlook', href: 'https://outlook.live.com/mail/' };
  if (domain.startsWith('yahoo.')) return { label: 'Open Yahoo Mail', href: 'https://mail.yahoo.com/' };
  if (domain === 'icloud.com' || domain === 'me.com') return { label: 'Open iCloud Mail', href: 'https://www.icloud.com/mail' };
  return null;
};

const errorText = (payload) => {
  if (!payload) return 'Something went wrong. Please try again.';
  if (typeof payload === 'string') return payload;
  const first = (v) => (Array.isArray(v) ? v[0] : v);
  return String(first(payload.error) || first(payload.detail) || first(payload.message) || first(payload.email) || 'Something went wrong. Please try again.');
};


const ForgotPassword = () => {
  const dispatch = useDispatch();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // Clear stale auth messages left over from other screens
  useEffect(() => {
    dispatch(clearError());
    dispatch(clearSuccess());
  }, [dispatch]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async (address) => {
    setLoading(true);
    setServerError('');
    const result = await dispatch(forgotPassword({ email: address }));
    setLoading(false);
    if (forgotPassword.fulfilled.match(result)) {
      setSentTo(address);
      setCooldown(RESEND_SECONDS);
      return true;
    }
    setServerError(errorText(result.payload || result.error?.message));
    return false;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return setFieldError('Enter your email address.');
    if (!EMAIL_RE.test(value)) return setFieldError('That email address doesn’t look right.');
    setFieldError('');
    send(value);
  };

  const handleResend = async () => {
    if (cooldown > 0 || loading) return;
    await send(sentTo);
  };

  const inbox = sentTo ? inboxLink(sentTo) : null;

  return (
    <div className="dc-fresh flex min-h-screen bg-white">
      {/* Left panel */}
      <aside className="relative hidden w-[46%] max-w-[640px] flex-col justify-between overflow-hidden border-r border-slate-200 bg-[#F7F9FB] p-12 lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.14)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_70%_at_20%_10%,#000_20%,transparent_100%)]" />
          <div className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-brand/25 blur-[100px]" />
          <div className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-amber-300/30 blur-[100px]" />
        </div>

        <Logo />

        <div className="relative">
          <h1 className="text-[40px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900">
            Locked out?<br />Back in three steps.
          </h1>
          <ol className="mt-10 space-y-0">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <li key={s.title} className="relative flex gap-4 pb-8 last:pb-0">
                  {i < STEPS.length - 1 && <span aria-hidden className="absolute left-5 top-11 h-[calc(100%-2.75rem)] w-px bg-slate-300/80" />}
                  <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-dark shadow-card"><Icon size={18} /></span>
                  <div className="pt-0.5">
                    <p className="font-bold text-slate-900">{s.title}</p>
                    <p className="mt-0.5 text-sm text-slate-500">{s.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-slate-500">
          <ShieldCheck size={16} className="text-brand-dark" /> Reset links work once and expire after a short time.
        </p>
      </aside>

      {/* Right panel */}
      <main className="flex flex-1 flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="lg:invisible"><Logo /></div>
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition-colors hover:text-brand-dark">
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px]">
            <AnimatePresence mode="wait" initial={false}>
              {!sentTo ? (
                <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-dark"><KeyRound size={22} /></span>
                  <h2 className="mt-5 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[32px]">Reset your password</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-500">
                    Enter the email you signed up with and we’ll send you a link to choose a new password.
                  </p>

                  {serverError && (
                    <div role="alert" className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                      <span>{serverError}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
                    <div>
                      <label htmlFor="email" className="text-sm font-semibold text-slate-900">Email address</label>
                      <div className="relative mt-1.5">
                        <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          autoFocus
                          value={email}
                          onChange={(e) => { setEmail(e.target.value); if (fieldError) setFieldError(''); }}
                          placeholder="you@example.com"
                          aria-invalid={Boolean(fieldError)}
                          aria-describedby={fieldError ? 'email-error' : undefined}
                          className={`h-[52px] w-full rounded-xl border bg-white pl-12 pr-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                            fieldError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-brand focus:ring-brand-light'
                          }`}
                        />
                      </div>
                      {fieldError && <p id="email-error" className="mt-1.5 text-[13px] font-medium text-red-600">{fieldError}</p>}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? (
                        <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Sending link</>
                      ) : (
                        <>Send reset link <ArrowRight size={17} /></>
                      )}
                    </button>
                  </form>

                  <p className="mt-8 text-center text-sm text-slate-500">
                    Remembered it?{' '}
                    <Link to="/login" className="font-semibold text-brand-dark hover:underline">Sign in</Link>
                  </p>
                </motion.div>
              ) : (
                <motion.div key="sent" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <MailCheck size={26} />
                  </span>
                  <h2 className="mt-5 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[32px]">Check your inbox</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-500">
                    If an account exists for <span className="break-all font-semibold text-slate-900">{sentTo}</span>, a reset link is on its way.
                  </p>

                  {serverError && (
                    <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                      <span>{serverError}</span>
                    </div>
                  )}

                  <div className="mt-7 space-y-3">
                    {inbox && (
                      <a href={inbox.href} target="_blank" rel="noopener noreferrer" className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark">
                        {inbox.label} <ExternalLink size={16} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={cooldown > 0 || loading}
                      className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-xl border text-[15px] font-semibold transition-colors disabled:cursor-not-allowed ${
                        inbox ? 'border-slate-300 bg-white text-slate-700 hover:border-brand disabled:opacity-60' : 'border-transparent bg-slate-900 text-white hover:bg-brand-dark disabled:opacity-60'
                      }`}
                    >
                      <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                      {loading ? 'Sending' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}
                    </button>
                  </div>

                  <div className="mt-7 rounded-2xl border border-slate-200 bg-[#F7F9FB] p-4 text-[13px] leading-relaxed text-slate-600">
                    <p className="font-semibold text-slate-900">Nothing yet?</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      <li>Check your spam or promotions folder.</li>
                      <li>Make sure the address is the one you signed up with.</li>
                      <li>Wait a minute, then resend.</li>
                    </ul>
                  </div>

                  <button type="button" onClick={() => { setSentTo(''); setServerError(''); setCooldown(0); }} className="mt-6 w-full text-center text-sm font-semibold text-slate-600 hover:text-brand-dark">
                    Use a different email
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>o
    </div>
  );
};

export default ForgotPassword;