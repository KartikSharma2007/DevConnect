import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailWarning, Loader2, MailCheck } from 'lucide-react';
import axiosInstance from '../../utils/axios';
import { getMe } from '../../store/slices/authSlice';

/* Opened from the "Verify email" button in the email DevConnect sends. */
const VerifyEmail = () => {
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const requestedEmail = params.get('email') || '';
  const { isAuthenticated } = useSelector((state) => state.auth);

  const [state, setState] = useState(token ? 'loading' : 'request'); // request | loading | success | expired | invalid
  const [email, setEmail] = useState(requestedEmail);
  const [resend, setResend] = useState({ sending: false, message: '', error: '' });

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    axiosInstance
      .post('/auth/verify-email/', { token })
      .then((res) => {
        if (cancelled) return;
        setEmail(res.data?.email || '');
        setState('success');
        if (isAuthenticated) dispatch(getMe()); // refresh the "Verified" badge everywhere
      })
      .catch((err) => {
        if (cancelled) return;
        setState(err.response?.data?.code === 'expired' ? 'expired' : 'invalid');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const sendNewLink = async (event) => {
    event.preventDefault();
    setResend({ sending: true, message: '', error: '' });
    try {
      const res = await axiosInstance.post('/auth/verify-email/resend/', { email: email.trim() });
      setResend({ sending: false, message: res.data?.message || 'If this address needs verification, a link will be sent.', error: '' });
    } catch (err) {
      setResend({ sending: false, message: '', error: err.response?.data?.error || 'Could not request a new link. Try again in a moment.' });
    }
  };

  const view = {
    request: { icon: <MailCheck size={30} />, tone: 'bg-brand-light text-brand-dark', title: 'Resend a verification link', body: 'Enter the email address you used to sign up. If it belongs to an unverified account, we will send a fresh link.' },
    loading: { icon: <Loader2 size={30} className="animate-spin" />, tone: 'bg-brand-light text-brand-dark', title: 'Verifying your email…', body: 'One moment.' },
    success: { icon: <CheckCircle2 size={32} />, tone: 'bg-emerald-50 text-emerald-600', title: 'Email verified', body: email ? `${email} is now confirmed. Thanks!` : 'Your email address is now confirmed. Thanks!' },
    expired: { icon: <MailWarning size={32} />, tone: 'bg-amber-50 text-amber-600', title: 'This link has expired', body: 'Verification links last 3 days. Request a new one and we will email it right away.' },
    invalid: { icon: <MailWarning size={32} />, tone: 'bg-red-50 text-red-600', title: 'This link is not valid', body: 'It may have been used already, or your email address was changed since it was sent.' },
  }[state];

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${view.tone}`}>{view.icon}</span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">{view.title}</h1>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-slate-500">{view.body}</p>

        {state === 'success' && (
          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="btn-solid mt-6 inline-flex min-h-11 items-center justify-center rounded-full px-7 text-sm font-semibold">
            {isAuthenticated ? 'Go to dashboard' : 'Sign in'}
          </Link>
        )}

        {(state === 'request' || state === 'expired' || state === 'invalid') && (
          <form onSubmit={sendNewLink} className="mt-6 space-y-3 text-left">
            <label htmlFor="verification-email" className="block text-sm font-semibold text-slate-700">Email address</label>
            <input
              id="verification-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="h-12 w-full rounded-xl border border-slate-300 px-4 text-sm text-slate-900 outline-none transition focus:border-brand focus:ring-4 focus:ring-brand-light"
            />
            <button
              type="submit"
              disabled={resend.sending}
              className="btn-solid inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold disabled:opacity-60"
            >
              {resend.sending ? <Loader2 size={16} className="animate-spin" /> : <MailCheck size={16} />}
              Send verification link
            </button>
            {resend.message && <p className="text-sm font-medium text-emerald-600" role="status">{resend.message}</p>}
            {resend.error && <p className="text-sm font-medium text-red-600" role="alert">{resend.error}</p>}
            <Link to="/login" className="block pt-1 text-center text-sm font-semibold text-brand-dark hover:underline">Back to sign in</Link>
          </form>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;