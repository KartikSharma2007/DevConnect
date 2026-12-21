import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Globe, Check } from 'lucide-react';
import {
  logoUrl, lookupOrgDomain, normalizeDomain, directorySuggestions, searchOrganisations, skillIconUrl,
  cachedOrgDomain, resolveOrgDomain,
} from '../../utils/orgLogo';
import { inputClasses } from './ui';

const TONES = [
  'from-brand to-brand-dark',
  'from-indigo-500 to-violet-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-sky-400 to-blue-600',
];

/* An <img> that reports failure so callers can fall back */
const useImageFailed = (src) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return [failed, () => setFailed(true)];
};

/*
  Company / school logo tile. Uses the saved domain, or a known-organisation match
  by name, and falls back to a coloured letter tile when there is no logo.
*/
export const OrgLogo = ({
  name, domain, seed = 0, icon: Icon, tone, className = 'h-12 w-12', rounded = 'rounded-2xl', ring = true, autoResolve = true,
}) => {
  const known = normalizeDomain(domain) || lookupOrgDomain(name);
  const [found, setFound] = useState(() => (known || !autoResolve ? '' : cachedOrgDomain(name) || ''));

  // Older entries saved without a domain: look the organisation up once (cached)
  useEffect(() => {
    if (known || !autoResolve) {
      setFound('');
      return undefined;
    }
    let cancelled = false;
    resolveOrgDomain(name).then((d) => !cancelled && setFound(d));
    return () => {
      cancelled = true;
    };
  }, [name, known, autoResolve]);

  const resolved = known || found;
  const src = resolved ? logoUrl(resolved) : '';
  const [failed, onError] = useImageFailed(src);
  const ringCls = ring ? 'ring-4 ring-white' : '';

  if (src && !failed) {
    return (
      <div
        className={`relative z-10 flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 shadow-sm ${rounded} ${ringCls} ${className}`}
        style={{ background: '#fff' }}
      >
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={onError}
          className="h-full w-full object-contain p-1.5"
        />
      </div>
    );
  }
  return (
    <div
      className={`relative z-10 flex shrink-0 items-center justify-center bg-gradient-to-br ${tone || TONES[seed % TONES.length]} text-lg font-bold text-white shadow-sm ${rounded} ${ringCls} ${className}`}
    >
      {Icon ? <Icon size={20} /> : (name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
};

/* Technology logo for a skill (React, Docker, ...). Renders `fallback` if none exists. */
export const SkillIcon = ({ name, fallback, className = 'h-8 w-8' }) => {
  const src = skillIconUrl(name);
  const [failed, onError] = useImageFailed(src);
  if (!src || failed) return fallback;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg border border-slate-200 ${className}`} style={{ background: '#fff' }}>
      <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={onError} className="h-[60%] w-[60%] object-contain" />
    </span>
  );
};

/*
  Name input with LinkedIn-style suggestions. Picking one fills the name AND the
  website domain (so the logo is saved with the entry). Typing a known name resolves
  the logo automatically; anything else can be given a website by hand.

  onChange({ name, domain })
*/
export const OrgInput = ({ value, domain, onChange, kind = 'company', placeholder, required, maxLength = 150, name: fieldName }) => {
  const listId = useId();
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [showSite, setShowSite] = useState(false);

  const effectiveDomain = normalizeDomain(domain) || lookupOrgDomain(value);

  // Suggestions: instant directory matches, then live Wikidata results
  useEffect(() => {
    const q = String(value || '').trim();
    if (!open || q.length < 2) {
      setItems([]);
      return undefined;
    }
    const local = directorySuggestions(q, kind);
    setItems(local);
    setActive(-1);
    if (q.length < 3) return undefined;

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const remote = await searchOrganisations(q, ctrl.signal);
        const seen = new Set(local.map((i) => i.domain));
        setItems([...local, ...remote.filter((r) => !seen.has(r.domain))].slice(0, 8));
      } catch {
        /* offline or blocked — directory suggestions still work */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
      setLoading(false);
    };
  }, [value, open, kind]);

  // Close when clicking elsewhere
  useEffect(() => {
    const onDoc = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const pick = (item) => {
    onChange({ name: item.name, domain: item.domain });
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef}>
      <div className="relative">
      <div className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2">
        <OrgLogo name={value} domain={effectiveDomain} autoResolve={false} className="h-7 w-7 text-xs" rounded="rounded-lg" ring={false} />
      </div>
      <input
        id={fieldName}
        name={fieldName}
        value={value}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          const v = e.target.value;
          setOpen(true);
          // a hand-typed name keeps no stale domain unless it is a known organisation
          onChange({ name: v, domain: lookupOrgDomain(v) });
        }}
        className={`${inputClasses} pl-12 pr-9`}
      />
      {loading && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />}

      {open && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white py-1.5 shadow-lg2"
        >
          {items.map((item, i) => (
            <li key={`${item.domain}-${item.name}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${i === active ? 'bg-brand-light' : 'hover:bg-slate-50'}`}
              >
                <OrgLogo name={item.name} domain={item.domain} autoResolve={false} seed={i} className="h-9 w-9 text-sm" rounded="rounded-lg" ring={false} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{item.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {item.description ? `${item.description} · ` : ''}{item.domain}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        {effectiveDomain ? (
          <span className="inline-flex items-center gap-1 text-emerald-600"><Check size={12} /> Logo from {effectiveDomain}</span>
        ) : (
          <span>Pick a suggestion to add the logo automatically.</span>
        )}
        <button
          type="button"
          onClick={() => setShowSite((v) => !v)}
          className="inline-flex items-center gap-1 font-semibold text-brand-dark hover:underline"
        >
          <Globe size={12} /> {showSite ? 'Hide website' : effectiveDomain ? 'Wrong logo?' : 'Set website'}
        </button>
      </div>
      {showSite && (
        <input
          value={domain || ''}
          onChange={(e) => onChange({ name: value, domain: e.target.value })}
          onBlur={(e) => onChange({ name: value, domain: normalizeDomain(e.target.value) })}
          placeholder="Website, e.g. unifiedmentor.com"
          maxLength={120}
          aria-label="Website used for the logo"
          className={`${inputClasses} mt-2`}
        />
      )}
    </div>
  );
};