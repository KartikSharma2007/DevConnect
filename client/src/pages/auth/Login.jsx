import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useAnimationControls, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight, Users, Zap, MessageCircle } from 'lucide-react';
import { Logo } from '../../layouts/Navbar';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton';
import { login, googleLogin, clearError } from '../../store/slices/authSlice';
import { nextPath } from '../../utils/redirect';

const getErrorMessage = (err) => {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err.code === 'email_not_verified') return err.error || 'Verify your email address before signing in.';
  if (err.error) return err.error;
  if (err.message) return err.message;
  if (err.detail) return err.detail;
  // Handle specific non_field_errors from backend
  if (err.non_field_errors && Array.isArray(err.non_field_errors) && err.non_field_errors[0] === 'Unable to log in with provided credentials.') {
    return 'Invalid email or password.';
  }
  const firstKey = Object.keys(err)[0];
  if (firstKey) {
    const val = err[firstKey];
    return `${firstKey}: ${Array.isArray(val) ? val[0] : val}`;
  }
  return 'Something went wrong. Please try again.';
};


const fieldClasses = (hasError) =>
  `h-[52px] w-full rounded-xl border bg-white pl-12 pr-4 text-[15px] text-slate-900 placeholder:text-slate-400 transition-shadow focus:outline-none focus:ring-4 ${
    hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-brand focus:ring-brand-light'
  }`;


const rise = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
};
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } };

const DEVS = [
  { name: 'Aarav Khanna', role: 'Full stack', score: 80, tags: ['react', 'node.js', 'docker'], tone: 'from-rose-400 to-pink-600', pos: 'left-0 top-2', depth: 22, delay: 0 },
  { name: 'Sara Khan', role: 'Frontend', score: 60, tags: ['react', 'tailwind'], tone: 'from-sky-400 to-blue-600', pos: 'right-0 top-[128px]', depth: 40, delay: 0.9 },
  { name: 'Meera Iyer', role: 'Backend', score: 40, tags: ['django', 'postgres'], tone: 'from-emerald-400 to-teal-600', pos: 'left-10 bottom-0', depth: 12, delay: 1.7 },
];

const MiniCard = ({ d, mx, my, still }) => {
  const x = useTransform(mx, (v) => v * d.depth);
  const y = useTransform(my, (v) => v * d.depth);
  return (
    <motion.div style={still ? undefined : { x, y }} className={`absolute ${d.pos} w-[250px]`}>
      <motion.div
        animate={still ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: d.delay }}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.35)]"
      >
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${d.tone} text-sm font-bold text-white`}>{d.name.split(' ').map((p) => p[0]).join('')}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900">{d.name}</p>
            <p className="text-xs text-slate-500">{d.role}</p>
          </div>
          <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand-dark">{d.score}%</span>
        </div>
        <div className="mt-3 flex gap-1.5">
          {d.tags.map((t) => <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-500">#{t}</span>)}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <motion.div initial={{ width: 0 }} animate={{ width: `${d.score}%` }} transition={{ duration: 1.2, delay: 0.5 + d.delay * 0.3, ease: 'easeOut' }} className="h-full rounded-full bg-brand" />
        </div>
      </motion.div>
    </motion.div>
  );
};

const Showcase = () => {
  const reduce = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 80, damping: 18 });
  const my = useSpring(rawY, { stiffness: 80, damping: 18 });

  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    rawX.set((e.clientX - r.left) / r.width - 0.5);
    rawY.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => { rawX.set(0); rawY.set(0); };

  return (
    <div onMouseMove={onMove} onMouseLeave={onLeave} className="relative mx-auto mt-10 h-[410px] w-[360px] max-w-full">
      <svg aria-hidden viewBox="0 0 360 410" className="absolute inset-0 h-full w-full">
        <motion.path d="M110 70 C 190 80, 230 120, 250 170" fill="none" stroke="rgba(8,166,184,0.45)" strokeWidth="1.5" strokeDasharray="5 6"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: 0.4 }} />
        <motion.path d="M250 248 C 240 290, 170 290, 140 318" fill="none" stroke="rgba(8,166,184,0.45)" strokeWidth="1.5" strokeDasharray="5 6"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: 0.8 }} />
        {!reduce && (
          <circle r="4" fill="#08A6B8">
            <animateMotion dur="3.6s" repeatCount="indefinite" path="M110 70 C 190 80, 230 120, 250 170" />
          </circle>
        )}
      </svg>
      {DEVS.map((d) => <MiniCard key={d.name} d={d} mx={mx} my={my} still={reduce} />)}
    </div>
  );
};

const FEATURES = [
  { icon: Users, text: 'Find developers by skill' },
  { icon: Zap, text: 'Join or start projects' },
  { icon: MessageCircle, text: 'Chat in real time' },
];

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error, success, isAuthenticated } = useSelector((state) => state.auth);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    rememberMe: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const { state: routeState, search } = useLocation(); // Register passes a 2FA challenge here
  const destination = nextPath(search); // the page they were trying to open
  const routeError = new URLSearchParams(search).get('error');
  const displayError = error || routeError;
  const [challenge, setChallenge] = useState(
    routeState?.challenge ? { id: routeState.challenge, remember: true } : null,
  ); // set when the account needs a 2FA code
  const [code, setCode] = useState('');

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    const value = code.replace(/\s/g, '');
    if (!value) return;
    const result = await dispatch(login({
      challenge: challenge.id,
      remember_me: challenge.remember,
      ...(/^\d{6}$/.test(value) ? { token: value } : { backup_code: value.toUpperCase() }),
    }));
    if (result.payload?.code === '2fa_expired') { setChallenge(null); setCode(''); }
  };
  const alertAnimation = useAnimationControls();
  const reduce = useReducedMotion(); // must be declared before the effect below that reads it

  useEffect(() => {
    if (isAuthenticated) {
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, navigate, destination]);

  useEffect(() => {
    if (error) {
      // Clear errors after a delay
      const timer = setTimeout(() => {
        dispatch(clearError());
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, dispatch]);


  useEffect(() => {
    if (!displayError && !success) return;
    alertAnimation.start({
      opacity: 1,
      x: displayError && !reduce ? [0, -8, 8, -5, 5, 0] : 0,
      transition: { duration: displayError ? 0.45 : 0.2 },
    });
  }, [alertAnimation, displayError, reduce, success]);


  const handleGoogleSuccess = (credentialResponse) => {
    setGoogleLoading(true);
    dispatch(googleLogin({
      credential: credentialResponse.credential,
      remember_me: formData.rememberMe,
    }))
      .unwrap()
      .then((data) => {
        if (data.require_2fa) {
          setChallenge({ id: data.challenge, remember: formData.rememberMe });
          setGoogleLoading(false);
          return;
        }
        navigate(destination, { replace: true });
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
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    // Clear field-specific errors on input
    if (name === 'username') setEmailError('');
    if (name === 'password') setPasswordError('');
  };

  const validateForm = () => {
    let isValid = true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.username) {
      setEmailError('Please enter your email');
      isValid = false;
    } else if (!emailRegex.test(formData.username)) {
      setEmailError('Please enter a valid email address');
      isValid = false;
    } else {
      setEmailError('');
    }

    if (!formData.password) {
      setPasswordError('Please enter your password');
      isValid = false;
    } else if (formData.password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      isValid = false;
    } else {
      setPasswordError('');
    }

    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (validateForm()) {
      // Only send username and password to the backend
      const loginData = {
        username: formData.username,
        password: formData.password,
        remember_me: formData.rememberMe,
      };
      const result = await dispatch(login(loginData));
      if (result.payload?.require_2fa) {
        setChallenge({ id: result.payload.challenge, remember: formData.rememberMe });
      }
    }
  };

  return (
    <div className="dc-fresh flex min-h-screen bg-white">
      {/* Left showcase (desktop) */}
      <aside className="relative hidden w-[52%] max-w-[760px] flex-col justify-between overflow-hidden border-r border-slate-200 bg-[#F7F9FB] p-12 lg:flex">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.14)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_70%_at_30%_30%,#000_20%,transparent_100%)]" />
          <motion.div animate={reduce ? undefined : { x: [0, 30, 0], y: [0, 20, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-brand/25 blur-[100px]" />
          <motion.div animate={reduce ? undefined : { x: [0, -30, 0], y: [0, -20, 0] }} transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }} className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-amber-300/30 blur-[100px]" />
        </div>

        <Logo />

        <div className="relative">
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-md text-[42px] font-extrabold leading-[1.06] tracking-[-0.03em] text-slate-900">
            Your next teammate is already here.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-4 max-w-sm text-base leading-relaxed text-slate-600">
            Sign in to see who matches your skills and which projects need you.
          </motion.p>
          <Showcase />
        </div>

        <ul className="relative flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2"><Icon size={16} className="text-brand-dark" /> {text}</li>
          ))}
        </ul>
      </aside>

      {/* Form */}
      <main className="relative flex flex-1 flex-col overflow-hidden px-5 py-6 sm:px-10">
        {/* mobile backdrop */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 lg:hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(8,166,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(8,166,184,0.14)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:linear-gradient(to_bottom,#000,transparent)]" />
          <div className="absolute -right-16 -top-20 h-60 w-60 rounded-full bg-brand/25 blur-[80px]" />
        </div>

        <div className="relative flex items-center justify-between gap-4">
          <div className="shrink-0 lg:invisible"><Logo /></div>
          <p className="flex flex-col items-end whitespace-nowrap text-[13px] leading-5 text-slate-500 sm:flex-row sm:items-center sm:gap-1 sm:text-sm">
            <span>New here?</span>
            <Link to="/register" className="font-semibold text-brand-dark hover:underline">Create account</Link>
          </p>
        </div>

        <div className="relative flex flex-1 items-center justify-center pb-8 pt-12 sm:py-12 lg:py-8">
          <motion.div variants={stagger} initial="hidden" animate="show" className="w-full max-w-[420px]">
            <motion.div variants={rise}>
              <h2 className="text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[34px]">Welcome back</h2>
              <p className="mt-2 text-[15px] text-slate-500">Sign in to continue your developer journey.</p>
            </motion.div>

            {(displayError || success) && (
              <motion.div initial={{ opacity: 0, x: 0 }} animate={alertAnimation}
                role="alert"
                className={`mt-6 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${displayError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                {displayError ? <AlertCircle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle size={18} className="mt-0.5 shrink-0" />}
                <div>
                  <span>{displayError ? getErrorMessage(displayError) : 'Signed in successfully.'}</span>
                  {error?.code === 'email_not_verified' && (
                    <Link to={`/verify-email?email=${encodeURIComponent(formData.username)}`} className="mt-1 block font-semibold underline">
                      Resend verification link
                    </Link>
                  )}
                </div>
              </motion.div>
            )}

            {challenge ? (
              <form onSubmit={handleVerifyCode} noValidate className="mt-7 space-y-5">
                <div>
                  <label htmlFor="code" className="text-sm font-semibold text-slate-900">Verification code</label>
                  <p className="mt-1 text-[13px] text-slate-500">Enter the 6-digit code from your authenticator app, or a backup code.</p>
                  <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
                    className="mt-2 h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-center text-lg tracking-[0.3em] text-slate-900 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light" />
                </div>
                <button type="submit" disabled={isLoading || !code.trim()}
                  className="flex h-[52px] w-full items-center justify-center rounded-xl bg-slate-900 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-70">
                  {isLoading ? 'Verifying' : 'Verify and sign in'}
                </button>
                <button type="button" onClick={() => { setChallenge(null); setCode(''); }} className="w-full py-2 text-sm font-semibold text-brand-dark hover:underline">
                  Back to sign in
                </button>
              </form>
            ) : (<>
            <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
              <motion.div variants={rise}>
                <label htmlFor="email" className="text-sm font-semibold text-slate-900">Email address</label>
                <div className="relative mt-1.5">
                  <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="email" id="email" name="username" inputMode="email" value={formData.username} onChange={handleChange}
                    autoComplete="username" autoFocus placeholder="you@example.com" aria-invalid={Boolean(emailError)} className={fieldClasses(emailError)} />
                </div>
                {emailError && <p className="mt-1.5 text-[13px] font-medium text-red-600">{emailError}</p>}
              </motion.div>

              <motion.div variants={rise}>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-semibold text-slate-900">Password</label>
                  <Link to="/forgot-password" className="text-[13px] font-semibold text-brand-dark hover:underline">Forgot password?</Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type={showPassword ? 'text' : 'password'} id="password" name="password" value={formData.password} onChange={handleChange}
                    autoComplete="current-password" placeholder="Enter your password" aria-invalid={Boolean(passwordError)} className={`${fieldClasses(passwordError)} pr-12`} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {passwordError && <p className="mt-1.5 text-[13px] font-medium text-red-600">{passwordError}</p>}
              </motion.div>

              <motion.label variants={rise} className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-slate-600">
                <input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange} className="h-4 w-4 rounded accent-brand" />
                Keep me signed in
              </motion.label>

              <motion.button variants={rise} whileTap={{ scale: 0.98 }} type="submit" disabled={isLoading}
                className="group flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-70">
                {isLoading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Signing in</>
                ) : (
                  <>Sign in <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>
                )}
              </motion.button>
            </form>

            <motion.div variants={rise} className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400">
              <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
            </motion.div>

            <motion.div variants={rise}>
              <GoogleAuthButton onSuccess={handleGoogleSuccess} onError={handleGoogleError} loading={googleLoading} />
            </motion.div>
            </>)}
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Login;