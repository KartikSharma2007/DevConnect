import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Plus } from 'lucide-react';
import { inputClasses } from './ui';

/* ------------------------------------------------------------------ */
/* Degree catalogue                                                    */
/* ------------------------------------------------------------------ */

export const DEGREE_GROUPS = [
  {
    key: 'ug',
    label: 'Undergraduate',
    hint: "Bachelor's",
    degrees: [
      'Bachelor of Technology (B.Tech)',
      'Bachelor of Engineering (B.E.)',
      'Bachelor of Science (B.Sc)',
      'Bachelor of Computer Applications (BCA)',
      'Bachelor of Commerce (B.Com)',
      'Bachelor of Arts (B.A.)',
      'Bachelor of Business Administration (BBA)',
      'Bachelor of Architecture (B.Arch)',
      'Bachelor of Design (B.Des)',
      'Bachelor of Pharmacy (B.Pharm)',
      'Bachelor of Laws (LL.B)',
      'Bachelor of Education (B.Ed)',
      'Bachelor of Medicine, Bachelor of Surgery (MBBS)',
    ],
  },
  {
    key: 'pg',
    label: 'Postgraduate',
    hint: "Master's",
    degrees: [
      'Master of Technology (M.Tech)',
      'Master of Engineering (M.E.)',
      'Master of Science (M.Sc)',
      'Master of Computer Applications (MCA)',
      'Master of Business Administration (MBA)',
      'Master of Commerce (M.Com)',
      'Master of Arts (M.A.)',
      'Master of Design (M.Des)',
      'Master of Pharmacy (M.Pharm)',
      'Master of Laws (LL.M)',
      'Post Graduate Diploma in Management (PGDM)',
      'Post Graduate Diploma (PG Diploma)',
    ],
  },
  {
    key: 'doc',
    label: 'Doctorate',
    hint: 'Research',
    degrees: ['Doctor of Philosophy (Ph.D.)', 'Doctor of Medicine (MD)'],
  },
  {
    key: 'other',
    label: 'Diploma & school',
    hint: 'Other',
    degrees: [
      'Diploma',
      'Advanced Diploma',
      'Polytechnic Diploma',
      'Certificate Program',
      'Higher Secondary (Class 12)',
      'Secondary (Class 10)',
    ],
  },
];

const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/*
  Degree field: click to open a grouped list (Undergraduate / Postgraduate / ...),
  type to filter, or keep your own wording ("Use “…”").
*/
const DegreeSelect = ({ value, onChange, placeholder = 'Select or type a degree', name = 'degree' }) => {
  const listId = useId();
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState('all');
  const [active, setActive] = useState(-1);

  const query = clean(value);

  // Flat, filtered list in display order (headers are rendered separately)
  const rows = useMemo(() => {
    const out = [];
    DEGREE_GROUPS.forEach((g) => {
      if (level !== 'all' && g.key !== level) return;
      const items = g.degrees.filter((d) => !query || clean(d).includes(query));
      if (items.length) out.push({ group: g, items });
    });
    return out;
  }, [level, query]);

  const flat = useMemo(() => rows.flatMap((r) => r.items), [rows]);
  const typed = String(value || '').trim();
  const canUseTyped = typed.length > 1 && !DEGREE_GROUPS.some((g) => g.degrees.some((d) => clean(d) === query));
  const total = flat.length + (canUseTyped ? 1 : 0);

  useEffect(() => {
    const onDoc = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const pick = (degree) => {
    onChange(degree);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (total ? (a + 1) % total : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (total ? (a <= 0 ? total - 1 : a - 1) : -1));
    } else if (e.key === 'Enter' && open && active >= 0) {
      e.preventDefault();
      pick(active < flat.length ? flat[active] : typed);
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  let index = -1; // running position across groups, for keyboard highlight

  return (
    <div ref={wrapRef} className="relative">
      <input
        id={name}
        name={name}
        value={value}
        maxLength={150}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        className={`${inputClasses} pr-10`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Show degrees"
        onClick={() => setOpen((v) => !v)}
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100"
      >
        <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1.5 w-[min(26rem,calc(100vw-3rem))] min-w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg2">
          {/* level filter */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 p-2">
            {[{ key: 'all', label: 'All' }, ...DEGREE_GROUPS].map((g) => (
              <button
                key={g.key}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setLevel(g.key);
                  setActive(-1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  level === g.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-brand-light hover:text-brand-dark'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto py-1">
            {rows.map(({ group, items }) => (
              <li key={group.key} role="presentation">
                <p className="sticky top-0 bg-white/95 px-4 pb-1 pt-2.5 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-slate-400 backdrop-blur">
                  {group.label} <span className="font-semibold normal-case tracking-normal text-slate-300">· {group.hint}</span>
                </p>
                <ul role="presentation">
                  {items.map((d) => {
                    index += 1;
                    const i = index;
                    const selected = clean(d) === query;
                    return (
                      <li key={d} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pick(d)}
                          onMouseEnter={() => setActive(i)}
                          className={`flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors ${
                            i === active ? 'bg-brand-light text-brand-dark' : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex-1">{d}</span>
                          {selected && <Check size={15} className="text-brand" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}

            {flat.length === 0 && !canUseTyped && (
              <li className="px-4 py-6 text-center text-sm text-slate-400">No degrees in this group</li>
            )}

            {canUseTyped && (
              <li role="option" aria-selected={false} className="border-t border-slate-100">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(typed)}
                  onMouseEnter={() => setActive(flat.length)}
                  className={`flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold transition-colors ${
                    active === flat.length ? 'bg-brand-light text-brand-dark' : 'text-brand-dark hover:bg-slate-50'
                  }`}
                >
                  <Plus size={15} /> Use “{typed}”
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export default DegreeSelect;