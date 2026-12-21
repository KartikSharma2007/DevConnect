import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, KeyRound, ShieldCheck, ArrowLeft, ArrowRight, Check, AlertCircle, CircleCheck, Link2Off } from 'lucide-react';
import { Logo } from '../../layouts/Navbar';
import { resetPassword, clearError, clearSuccess } from '../../store/slices/authSlice';

const TIPS = [
  'Use a password you don’t use anywhere else.',
  'A few unrelated words are easy to remember and hard to guess.',
  'A password manager can create and store one for you.',
];

const primaryBtn = 'flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-light disabled:cursor-not-allowed disabled:opacity-70';
const heading = 'mt-5 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[32px]';

const errorText = (payload) => {
  const fallback = 'Couldn’t reset your password. Please try again.';
  if (!payload) return fallback;
  if (typeof payload === 'string') return payload;
  const value = payload.password || payload.non_field_errors || payload.error || payload.detail || payload.message || Object.values(payload)[0];
  return String((Array.isArray(value) ? value[0] : value) || fallback);
};

const isBadLink = (payload) =>
  Boolean(payload?.token || payload?.uid) || /(invalid|expired).*(token|link)|(token|link).*(invalid|expired)/i.test(errorText(payload));

const getStrength = (pw) => {
  if (!pw) return { score: 0, label: '' };
  if (pw.length < 8) return { score: 1, label: 'Too short' };
  const score = 1 + [pw.length >= 10, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  return { score, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][score] };
};
const BAR_COLORS = ['', 'bg-red-500', 'bg-amber-500', 'bg-brand', 'bg-emerald-500'];

const PasswordField = ({ id, label, value, onChange, show, onToggle, error, ...rest }) => (
  <div>
    <label htmlFor={id} className="text-sm font-semibold text-slate-900">{label}</label>
    <div className="relative mt-1.5">
      <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`h-[52px] w-full rounded-xl border bg-white pl-12 pr-14 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${error ? 'border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-brand focus:ring-brand-light'}`}
        {...rest}
      />
      <button type="button" onClick={onToggle} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:text-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
    {error && <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-red-600">{error}</p>}
  </div>
);

const ResetPassword = () => {
  const dispatch = useDispatch();
  const { uid, token } = useParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [status, setStatus] = useState('form'); // form | loading | done | badLink

  // Don't carry auth messages into or out of this screen
  useEffect(() => {
    const clear = () => { dispatch(clearError()); dispatch(clearSuccess()); };
    clear();
    return clear;
  }, [dispatch]);

  const strength = getStrength(password);
  const matches = confirm.length > 0 && password === confirm;
  const loading = status === 'loading';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (password.length < 8) next.password = 'Use at least 8 characters.';
    else if (!confirm) next.confirm = 'Type your new password again.';
    else if (password !== confirm) next.confirm = 'Passwords don’t match.';
    setErrors(next);
    setServerError('');
    if (Object.keys(next).length) return;

    setStatus('loading');
    const result = await dispatch(resetPassword({ uid, token, password }));
    if (resetPassword.fulfilled.match(result)) return setStatus('done');
    if (isBadLink(result.payload)) return setStatus('badLink');
    setServerError(errorText(result.payload || result.error?.message));
    setStatus('form');
  };

  return (
    <div className="dc-fresh flex min-h-screen bg-white supports-[height:100dvh]:min-h-[100dvh]">
      <aside className="relative hidden w-[46%] max-w-[640px] flex-col justify-between overflow-hidden border-r border-slate-200 bg-[#F7F9FB] p-12 lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.14)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_70%_at_20%_10%,#000_20%,transparent_100%)]" />
          <div className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-brand/25 blur-[100px]" />
          <div className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-amber-300/30 blur-[100px]" />
        </div>
        <Logo />
        <div className="relative">
          <h1 className="text-[40px] font-extrabold leading-[1.08] tracking-[-0.03em] text-slate-900">One new password,<br />and you’re back.</h1>
          <ul className="mt-10 space-y-4">
            {TIPS.map((tip) => (
              <li key={tip} className="flex gap-3 text-[15px] leading-relaxed text-slate-600">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-brand-dark"><Check size={14} /></span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-slate-500">
          <ShieldCheck size={16} className="text-brand-dark" /> Reset links work once and expire after a short time.
        </p>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:px-10">
        <div className="flex items-center justify-between gap-3">
          <div className="lg:invisible"><Logo /></div>
          <Link to="/login" className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-slate-600 hover:text-brand-dark">
            <ArrowLeft size={15} /> Sign in
          </Link>
        </div>

        <div className="flex flex-1 justify-center py-8 sm:items-center">
          <div className="w-full max-w-[420px]">
            {status === 'done' || status === 'badLink' ? (
              <div role="status">
                <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${status === 'done' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                  {status === 'done' ? <CircleCheck size={26} /> : <Link2Off size={26} />}
                </span>
                <h2 className={heading}>{status === 'done' ? 'Password changed' : 'This link no longer works'}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-500">
                  {status === 'done' ? 'You can now sign in with your new password.' : 'It has expired or was already used. Request a new one to continue.'}
                </p>
                <Link to={status === 'done' ? '/login' : '/forgot-password'} className={`mt-7 ${primaryBtn}`}>
                  {status === 'done' ? 'Sign in' : 'Get a new link'} <ArrowRight size={17} />
                </Link>
              </div>
            ) : (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-dark"><KeyRound size={22} /></span>
                <h2 className={heading}>Choose a new password</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-500">Make it at least 8 characters long.</p>

                {serverError && (
                  <div role="alert" className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" /><span>{serverError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
                  <div>
                    <PasswordField id="password" label="New password" value={password} show={show} onToggle={() => setShow(!show)} error={errors.password}
                      onChange={(v) => { setPassword(v); setErrors({}); }} placeholder="Enter new password" />
                    <div className="mt-2.5 flex items-center gap-3" aria-live="polite">
                      <div className="flex flex-1 gap-1.5">
                        {[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= strength.score ? BAR_COLORS[strength.score] : 'bg-slate-200'}`} />)}
                      </div>
                      <span className="w-16 text-right text-xs font-semibold text-slate-600">{strength.label}</span>
                    </div>
                  </div>

                  <div>
                    <PasswordField id="confirmPassword" label="Confirm password" value={confirm} show={show} onToggle={() => setShow(!show)} error={errors.confirm}
                      onChange={(v) => { setConfirm(v); setErrors({}); }} placeholder="Type it again" />
                    {matches && !errors.confirm && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-emerald-600"><Check size={14} /> Passwords match</p>
                    )}
                  </div>

                  <button type="submit" disabled={loading} className={primaryBtn}>
                    {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Saving password</> : <>Save new password <ArrowRight size={17} /></>}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;