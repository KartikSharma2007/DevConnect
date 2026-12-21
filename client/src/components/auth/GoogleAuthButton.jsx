import { useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';

// Official four-colour Google "G"
const GoogleG = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/**
 * A fully styled "Continue with Google" button.
 *
 * Google only returns the ID token the server needs through its own embedded button,
 * which can't be restyled. So we draw our own button and lay Google's real button
 * over it, invisible but clickable. Hover and press states come from our button.
 */
const GoogleAuthButton = ({ onSuccess, onError, loading = false, label = 'Continue with Google', text = 'continue_with' }) => {
  const box = useRef(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.min(400, Math.max(200, Math.round(el.getBoundingClientRect().width))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className="group relative h-12 w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm transition-all duration-200 focus-within:ring-4 focus-within:ring-brand-light hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md active:translate-y-0"
    >
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 text-[15px] font-semibold text-slate-700">
        {loading ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" /> Signing in
          </>
        ) : (
          <>
            <GoogleG /> {label}
          </>
        )}
      </span>

      {/* Google's real button: invisible, stretched to cover ours */}
      {!loading && (
        <div aria-label={label} className="absolute inset-0 flex origin-top justify-center opacity-[0.01]" style={{ transform: 'scaleY(1.2)', height: '40px' }}>
          <GoogleLogin onSuccess={onSuccess} onError={onError} useOneTap={false} theme="outline" size="large" shape="rectangular" text={text} width={width} />
        </div>
      )}
    </div>
  );
};

export default GoogleAuthButton;