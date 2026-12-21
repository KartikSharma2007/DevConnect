import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
import { User, AtSign, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle, Check, ArrowRight, Users, FolderKanban, MessageCircle, Sparkles } from 'lucide-react';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
import { register, googleLogin } from '../../store/slices/authSlice';
import { Logo, BrandMark } from '../../layouts/Navbar';

const getErrorMessage = (err) => {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err.message) return err.message;
  if (err.detail) return err.detail;
  const firstKey = Object.keys(err)[0];
  if (firstKey) {
    const val = err[firstKey];
    return `${firstKey}: ${Array.isArray(val) ? val[0] : val}`;
  }
  return 'Something went wrong. Please try again.';
};

const fieldClasses = (hasError, extra = '') =>
  `h-12 w-full rounded-xl border bg-white pl-11 pr-4 text-[15px] text-slate-900 placeholder:text-slate-400 transition-shadow focus:outline-none focus:ring-4 ${extra} ${
    hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-brand focus:ring-brand-light'
  }`;

const getPasswordStrength = (password) => {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(score, 4);
};

const strengthMeta = [
  { label: 'Too short', color: 'bg-red-400' },
  { label: 'Weak', color: 'bg-red-400' },
  { label: 'Fair', color: 'bg-amber-400' },
  { label: 'Good', color: 'bg-teal-300' },
  { label: 'Strong', color: 'bg-emerald-400' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const rise = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
};
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } };

const NOTIFS = [
  { initials: 'AK', tone: 'from-rose-400 to-pink-500', text: <><b className="font-semibold text-white">Aarav</b> accepted your connection request</>, tag: 'Connection' },
  { initials: 'SK', tone: 'from-sky-400 to-blue-500', text: <><b className="font-semibold text-white">Sara</b> sent you a message</>, tag: 'Chat' },
  { initials: 'MI', tone: 'from-emerald-400 to-teal-500', text: <><b className="font-semibold text-white">Meera</b> invited you to join <span className="font-medium text-cyan-200">api-gateway</span></>, tag: 'Project' },
  { initials: 'RD', tone: 'from-amber-400 to-orange-500', text: <><b className="font-semibold text-white">Rohan</b> shares 3 of your skills</>, tag: 'Match' },
];

const HIGHLIGHTS = [
  { icon: Users, title: 'Skill matching', text: 'See who shares your stack.' },
  { icon: FolderKanban, title: 'Team projects', text: 'Join one or start your own.' },
  { icon: MessageCircle, title: 'Real-time chat', text: 'Talk to teammates directly.' },
];

/* Cycling sample notifications */
const NotificationStack = ({ reduce }) => {
  const [start, setStart] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const t = setInterval(() => setStart((v) => (v + 1) % NOTIFS.length), 2800);
    return () => clearInterval(t);
  }, [reduce]);
  const items = [0, 1, 2].map((i) => NOTIFS[(start + i) % NOTIFS.length]);
  return (
    <div className="relative">
      <p className="mb-3 text-xs font-semibold text-cyan-100/80">What your feed looks like</p>
      <div className="flex flex-col gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((n, i) => (
            <motion.div
              key={n.initials}
              layout={!reduce}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1 - i * 0.18, y: 0, scale: 1 - i * 0.02 }}
              exit={{ opacity: 0, y: -24, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15 backdrop-blur-md"
            >
              <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${n.tone} text-[11px] font-bold text-white`}>
                {n.initials}
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#075b68] bg-emerald-400" />
              </span>
              <p className="min-w-0 flex-1 text-[13px] leading-snug text-slate-200">{n.text}</p>
              <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-100">{n.tag}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

const Field = ({ id, label, icon: Icon, error, children }) => (
  <div>
    <label htmlFor={id} className="text-sm font-semibold text-slate-900">{label}</label>
    <div className="relative mt-1.5">
      <Icon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
      {children}
    </div>
    {error && <p className="mt-1.5 text-[13px] font-medium text-red-600">{error}</p>}
  </div>
);

const Register = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { isLoading, error, success, isAuthenticated } = useSelector((state) => state.auth);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    password2: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [googleLoading, setGoogleLoading] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [registrationEmail, setRegistrationEmail] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (error) setShakeKey((k) => k + 1);
  }, [error]);

  const handleGoogleSuccess = (credentialResponse) => {
    setGoogleLoading(true);
    dispatch(googleLogin(credentialResponse.credential))
      .unwrap()
      .then((data) => {
        if (data.require_2fa) {
          navigate('/login', { state: { challenge: data.challenge } });
          return;
        }
        navigate('/dashboard');
      })
      .catch((err) => {
        console.error('Google login failed:', err);
        setGoogleLoading(false);
      });
  };

  const handleGoogleError = () => {
    setGoogleLoading(false);
    console.error('Google login failed');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name] || (name === 'password' && errors.password2)) {
      setErrors((prev) => ({ ...prev, [name]: '', ...(name === 'password' ? { password2: '' } : {}) }));
    }
  };

  const validate = () => {
    const e = {};
    if (!formData.first_name.trim()) e.first_name = 'Enter your first name.';
    if (!formData.last_name.trim()) e.last_name = 'Enter your last name.';
    if (!formData.username.trim()) e.username = 'Choose a username.';
    if (!formData.email.trim()) e.email = 'Enter your email address.';
    else if (!EMAIL_RE.test(formData.email.trim())) e.email = 'That email address doesn’t look right.';
    if (formData.password.length < 8) e.password = 'Use at least 8 characters.';
    if (!formData.password2) e.password2 = 'Confirm your password.';
    else if (formData.password !== formData.password2) e.password2 = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const result = await dispatch(register({
      ...formData,
      email: formData.email.trim(),
      full_name: `${formData.first_name.trim()} ${formData.last_name.trim()}`.trim(),
    }));
    if (register.fulfilled.match(result)) {
      setRegistrationEmail(result.payload.email || formData.email.trim());
    }
  };

  const strength = getPasswordStrength(formData.password);
  const pw = formData.password;
  const rules = [
    ['8+ characters', pw.length >= 8],
    ['Upper and lower case', /[A-Z]/.test(pw) && /[a-z]/.test(pw)],
    ['A number', /\d/.test(pw)],
  ];
  const matches = formData.password2 && formData.password === formData.password2;

  return (
    <div className="dc-fresh flex min-h-screen bg-white">
      {/* Form (left, like the original layout) */}
      <main className="relative flex flex-1 flex-col overflow-hidden px-5 py-6 sm:px-10">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 lg:hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.14)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:linear-gradient(to_bottom,#000,transparent)]" />
          <div className="absolute -right-16 -top-20 h-60 w-60 rounded-full bg-brand/25 blur-[80px]" />
        </div>

        <div className="relative flex items-center justify-between gap-4">
          <div className="shrink-0 lg:invisible"><Logo /></div>
          <p className="flex flex-col items-end whitespace-nowrap text-[13px] leading-5 text-slate-500 sm:flex-row sm:items-center sm:gap-1 sm:text-sm">
            <span>Have an account?</span>
            <Link to="/login" className="font-semibold text-brand-dark hover:underline">Sign in</Link>
          </p>
        </div>

        <div className="relative flex flex-1 items-center justify-center pb-8 pt-12 sm:py-12 lg:py-8">
          <motion.div variants={stagger} initial="hidden" animate="show" className="w-full max-w-[440px]">
            <motion.div variants={rise}>
              <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[34px]">Create your account</h1>
              <p className="mt-2 text-[15px] text-slate-500">Set up your developer profile. It takes less than a minute.</p>
            </motion.div>

            {registrationEmail && (
              <motion.div variants={rise} role="status" className="mt-7 rounded-2xl border border-brand/20 bg-brand-light/50 p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-dark shadow-sm"><Mail size={21} /></span>
                <h2 className="mt-4 text-lg font-bold text-slate-900">Verify your email to continue</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  We sent a verification link to <strong className="break-all text-slate-800">{registrationEmail}</strong>. Open it to verify your address, then sign in to DevConnect.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                  <Link to={`/verify-email?email=${encodeURIComponent(registrationEmail)}`} className="text-brand-dark hover:underline">Didn’t receive it? Resend the link</Link>
                  <Link to="/login" className="text-slate-600 hover:text-slate-900">Go to sign in</Link>
                </div>
              </motion.div>
            )}

            <div className={registrationEmail ? 'hidden' : ''}>
            {(error || success) && (
              <motion.div key={shakeKey} initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: error && !reduce ? [0, -8, 8, -5, 5, 0] : 0 }} transition={{ duration: 0.45 }}
                role="alert"
                className={`mt-6 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                {error ? <AlertCircle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle size={18} className="mt-0.5 shrink-0" />}
                <span>{error ? getErrorMessage(error) : 'Account created. Taking you to your dashboard.'}</span>
              </motion.div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
              <motion.div variants={rise}>
                <Field id="username" label="Username" icon={AtSign} error={errors.username}>
                  <input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" autoFocus value={formData.username} onChange={handleChange} placeholder="Choose a username" aria-invalid={Boolean(errors.username)} className={fieldClasses(errors.username)} />
                </Field>
              </motion.div>

              <motion.div variants={rise}>
                <Field id="email" label="Email address" icon={Mail} error={errors.email}>
                  <input id="email" name="email" type="email" inputMode="email" autoComplete="email" value={formData.email} onChange={handleChange} placeholder="Enter your email" aria-invalid={Boolean(errors.email)} className={fieldClasses(errors.email)} />
                </Field>
              </motion.div>

              <motion.div variants={rise} className="grid gap-3 sm:gap-4" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <Field id="first_name" label="First name" icon={User} error={errors.first_name}>
                  <input id="first_name" name="first_name" type="text" autoComplete="given-name" value={formData.first_name} onChange={handleChange} placeholder="First name" aria-invalid={Boolean(errors.first_name)} className={fieldClasses(errors.first_name)} />
                </Field>
                <Field id="last_name" label="Last name" icon={User} error={errors.last_name}>
                  <input id="last_name" name="last_name" type="text" autoComplete="family-name" value={formData.last_name} onChange={handleChange} placeholder="Last name" aria-invalid={Boolean(errors.last_name)} className={fieldClasses(errors.last_name)} />
                </Field>
              </motion.div>

              <motion.div variants={rise}>
                <Field id="password" label="Password" icon={Lock} error={errors.password}>
                  <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={formData.password} onChange={handleChange} placeholder="Create a password" aria-invalid={Boolean(errors.password)} className={fieldClasses(errors.password, 'pr-12')} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </Field>
                <AnimatePresence initial={false}>
                  {pw && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                          {[0, 1, 2, 3].map((i) => (
                            <span key={i} className={`h-1.5 rounded-full transition-colors duration-300 ${i < strength ? strengthMeta[strength].color : 'bg-slate-200'}`} />
                          ))}
                        </div>
                        <span className="w-14 text-right text-xs font-semibold text-slate-500">{strengthMeta[strength].label}</span>
                      </div>
                      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {rules.map(([label, ok]) => (
                          <li key={label} className={`flex items-center gap-1 text-xs font-medium transition-colors ${ok ? 'text-emerald-600' : 'text-slate-400'}`}>
                            <Check size={12} /> {label}
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div variants={rise}>
                <Field id="password2" label="Confirm password" icon={Lock} error={errors.password2}>
                  <input id="password2" name="password2" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={formData.password2} onChange={handleChange} placeholder="Confirm your password" aria-invalid={Boolean(errors.password2)} className={fieldClasses(errors.password2, 'pr-12')} />
                  {matches && <Check size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-emerald-500" />}
                </Field>
              </motion.div>

              <motion.button variants={rise} whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.98 }} type="submit" disabled={isLoading}
                className="group relative flex h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-brand to-brand-dark text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(8,166,184,0.8)] transition-shadow hover:shadow-[0_14px_28px_-10px_rgba(8,166,184,0.9)] disabled:cursor-not-allowed disabled:opacity-70">
                <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/25 opacity-0 transition-all duration-700 group-hover:left-full group-hover:opacity-100" />
                {isLoading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Creating account</>
                ) : (
                  <>Create account <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>
                )}
              </motion.button>
            </form>

            <motion.div variants={rise} className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400">
              <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
            </motion.div>

            <motion.div variants={rise}>
              <GoogleAuthButton onSuccess={handleGoogleSuccess} onError={handleGoogleError} loading={googleLoading} label="Sign up with Google" text="signup_with" />
            </motion.div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Colour panel (right, like the original layout) */}
      <aside className="relative hidden w-[46%] max-w-[680px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#06424b] via-[#075b68] to-[#0b1f3a] p-12 text-white lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
          <motion.div animate={reduce ? undefined : { x: [0, -40, 0], y: [0, 30, 0] }} transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }} className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-cyan-400/35 blur-[90px]" />
          <motion.div animate={reduce ? undefined : { x: [0, 40, 0], y: [0, -30, 0] }} transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }} className="absolute -bottom-28 -left-16 h-80 w-80 rounded-full bg-teal-300/25 blur-[90px]" />
          <motion.div animate={reduce ? undefined : { x: [0, 25, 0], y: [0, 25, 0] }} transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }} className="absolute right-10 top-1/2 h-56 w-56 rounded-full bg-amber-300/20 blur-[90px]" />
        </div>

        <div className="relative z-10">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" onDark />
            <span className="text-[17px] font-extrabold tracking-[-0.045em]">Dev<span className="text-[#2CC9DC]">Connect</span></span>
          </motion.div>

          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="mt-12 max-w-md text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em]">
            Find the developers behind your next project.
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 max-w-sm text-[15px] leading-relaxed text-cyan-50/80">
            Add your skills, get matched with people who share your stack, and build together.
          </motion.p>

          <motion.ul initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 0.35 } } }} className="mt-8 grid max-w-md gap-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <motion.li key={title} variants={rise} whileHover={reduce ? undefined : { y: -4 }} className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-300/20 text-cyan-100"><Icon size={16} /></span>
                <p className="mt-3 text-[13px] font-bold">{title}</p>
                <p className="mt-0.5 text-xs leading-snug text-cyan-50/70">{text}</p>
              </motion.li>
            ))}
          </motion.ul>
        </div>

        <div className="relative z-10 mt-8">
          <NotificationStack reduce={reduce} />
          <p className="mt-5 flex items-center gap-2 text-xs text-cyan-100/70"><Sparkles size={13} /> Set up takes under a minute.</p>
        </div>
      </aside>
    </div>
  );
};

export default Register;