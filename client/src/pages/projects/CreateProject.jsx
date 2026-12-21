import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Rocket, ImagePlus, X, Check, ArrowLeft, ArrowRight, Calendar, Users, Clock, Minus, Plus,
  Tag, Loader2, FileText, Layers, Sparkles, Globe, PlayCircle, Eye, ChevronLeft, RotateCcw,
} from 'lucide-react';
import { GithubIcon } from '../../components/BrandIcons';
import axiosInstance from '../../utils/axios';
import { createProject } from '../../store/slices/projectSlice';
import { fetchProfile } from '../../store/slices/profileSlice';
import {
  CATEGORY_OPTIONS, STATUS_OPTIONS, DIFFICULTY_OPTIONS, TIME_COMMITMENT_OPTIONS, ROLE_OPTIONS,
  STATUS_STYLES, categoryOf, labelOf,
} from '../../components/project/projectOptions';

// text-base on phones keeps iOS from zooming into the field when it is focused
const inputClasses =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light sm:py-3 sm:text-sm';

const STEPS = [
  { key: 'basics', title: 'Basics', icon: FileText, heading: 'Start with the basics', blurb: 'Name your project and say what it is.' },
  { key: 'details', title: 'Details', icon: Sparkles, heading: 'Add the details', blurb: 'Explain the goals and set the stage and timeline.' },
  { key: 'team', title: 'Team & tech', icon: Layers, heading: 'Build your team', blurb: 'Choose the stack and the people you need.' },
  { key: 'launch', title: 'Links & launch', icon: Rocket, heading: 'Review and launch', blurb: 'Add your links, check the summary and publish.' },
];

// API field -> step that contains it (used to jump to the step with an error)
const FIELD_STEP = {
  title: 0, short_description: 0, category: 0, image: 0,
  full_description: 1, status: 1, difficulty: 1, tags: 1, start_date: 1, end_date: 1,
  technology_ids: 2, technologies: 2, required_skill_ids: 2, required_skills: 2, roles_needed: 2,
  team_size: 2, time_commitment: 2, is_open: 2,
  github_url: 3, live_url: 3, demo_url: 3,
};

const INITIAL = {
  title: '',
  short_description: '',
  full_description: '',
  category: 'web',
  status: 'recruiting',
  difficulty: 'beginner',
  tags: [],
  start_date: '',
  end_date: '',
  technology_ids: [],
  required_skill_ids: [],
  roles_needed: [],
  team_size: 4,
  time_commitment: 'casual',
  is_open: true,
  github_url: '',
  live_url: '',
  demo_url: '',
};

/* Drafts are kept in the browser so a refresh or app switch doesn't lose the form */
const DRAFT_KEY = 'devconnect:project-draft';
const readDraft = () => {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.data !== 'object') return null;
    return { data: { ...INITIAL, ...parsed.data }, step: Math.min(Math.max(Number(parsed.step) || 0, 0), STEPS.length - 1) };
  } catch {
    return null;
  }
};
const writeDraft = (data, step) => {
  try {
    if (JSON.stringify(data) === JSON.stringify(INITIAL)) window.localStorage.removeItem(DRAFT_KEY);
    else window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ data, step }));
  } catch { /* storage unavailable */ }
};
const clearDraft = () => {
  try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
};

const Label = ({ htmlFor, children, optional, hint }) => (
  <div className="mb-2">
    <label htmlFor={htmlFor} className="text-sm font-semibold text-slate-900">
      {children}
      {optional && <span className="ml-1.5 text-xs font-normal text-slate-400">optional</span>}
    </label>
    {hint && <p className="mt-0.5 text-xs leading-snug text-slate-500">{hint}</p>}
  </div>
);

const FieldError = ({ message }) =>
  message ? <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">{message}</p> : null;

/* Segmented control (single choice) */
const Segmented = ({ options, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => (
      <motion.button
        key={o.value}
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={() => onChange(o.value)}
        aria-pressed={value === o.value}
        className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors sm:py-2 ${
          value === o.value
            ? 'border-transparent bg-gradient-to-r from-brand to-brand-dark text-white shadow-md'
            : 'border-slate-200 bg-white text-slate-600 hover:border-brand/40 hover:bg-brand-light/60'
        }`}
      >
        {o.label}
      </motion.button>
    ))}
  </div>
);

/* Pick several items from the skills catalogue */
const ChipPicker = ({ options, loading, selected, onToggle, placeholder }) => {
  const [query, setQuery] = useState('');
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options
      .filter((o) => !selected.includes(o.id) && (!q || o.name.toLowerCase().includes(q)))
      .slice(0, 14);
  }, [options, selected, query]);

  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {selected.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-wrap gap-2 overflow-hidden"
          >
            {selected.map((id) => (
              <motion.span
                key={id}
                layout
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-brand to-brand-dark py-1 pl-3 pr-1.5 text-sm font-medium text-white shadow-sm"
              >
                {byId.get(id)?.name || id}
                <button
                  type="button"
                  onClick={() => onToggle(id)}
                  aria-label={`Remove ${byId.get(id)?.name}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/25 hover:text-white"
                >
                  <X size={14} />
                </button>
              </motion.span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className={inputClasses}
      />
      <div className="flex flex-wrap gap-2">
        {loading && <span className="text-sm text-slate-400">Loading...</span>}
        {!loading && suggestions.length === 0 && <span className="text-sm text-slate-400">No matches</span>}
        {suggestions.map((o) => (
          <motion.button
            key={o.id}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onToggle(o.id)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark"
          >
            <Plus size={13} /> {o.name}
          </motion.button>
        ))}
      </div>
    </div>
  );
};

/* Free-text tags (Enter or comma adds one) */
const TagInput = ({ tags, onChange }) => {
  const [text, setText] = useState('');
  const add = (raw) => {
    const t = raw.trim().replace(/^#/, '').slice(0, 30);
    if (!t || tags.includes(t) || tags.length >= 10) return;
    onChange([...tags, t]);
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 transition-all focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-light">
        <Tag size={15} className="text-slate-400" />
        {tags.map((t) => (
          <motion.span
            key={t}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center gap-1 rounded-full bg-brand-light py-0.5 pl-2.5 pr-1 text-xs font-semibold text-brand-dark"
          >
            #{t}
            <button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white">
              <X size={11} />
            </button>
          </motion.span>
        ))}
        <input
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            if (v.endsWith(',')) { add(v.slice(0, -1)); setText(''); } else setText(v);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); add(text); setText(''); }
            if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1));
          }}
          onBlur={() => { add(text); setText(''); }}
          placeholder={tags.length ? '' : 'saas, open-source, hackathon...'}
          enterKeyHint="done"
          className="min-w-[8rem] flex-1 bg-transparent py-1 text-base focus:outline-none sm:text-sm"
        />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">Press Enter or comma to add. Up to 10 tags.</p>
    </div>
  );
};

/* Live preview card — shown beside the form on large screens and in a sheet on phones */
const PreviewCard = ({ data, imagePreview, skills }) => {
  const cat = categoryOf(data.category);
  const CatIcon = cat.icon;
  const skillName = (id) => skills.find((s) => s.id === id)?.name;
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg2">
      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-[#06424b]">
        {imagePreview ? (
          <img src={imagePreview} alt="" className="h-full w-full object-cover" />
        ) : (
          <>
            <div className="orb -left-6 -top-10 h-32 w-32 bg-brand" />
            <div className="orb -bottom-12 right-0 h-36 w-36 bg-indigo-500" style={{ animationDelay: '-5s' }} />
            <div className="absolute inset-0 flex items-center justify-center text-white/80">
              <AnimatePresence mode="wait">
                <motion.div key={data.category} initial={{ scale: 0.5, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.5, opacity: 0 }}>
                  <CatIcon size={46} />
                </motion.div>
              </AnimatePresence>
            </div>
          </>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[data.status]}`}>{data.status}</span>
      </div>
      <div className="space-y-3 p-5">
        <h3 className={`text-lg font-extrabold leading-tight [overflow-wrap:anywhere] ${data.title ? 'text-slate-900' : 'text-slate-300'}`}>{data.title || 'Your project title'}</h3>
        <p className={`line-clamp-3 text-sm ${data.short_description ? 'text-slate-600' : 'text-slate-300'}`}>{data.short_description || 'A short description will appear here...'}</p>

        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{cat.label}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-600">{data.difficulty}</span>
        </div>

        {data.technology_ids.length > 0 && (
          <div className="flex flex-wrap gap-x-2.5 gap-y-1">
            {data.technology_ids.slice(0, 6).map((id) => (
              <span key={id} className="font-mono text-xs font-medium text-brand-dark">#{(skillName(id) || '').toLowerCase().replace(/\s+/g, '')}</span>
            ))}
            {data.technology_ids.length > 6 && <span className="text-xs text-slate-400">+{data.technology_ids.length - 6}</span>}
          </div>
        )}

        {data.roles_needed.length > 0 && (
          <p className="text-xs text-slate-500"><span className="font-semibold text-slate-700">Looking for:</span> {data.roles_needed.map((r) => labelOf(ROLE_OPTIONS, r)).join(', ')}</p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Users size={13} /> {data.team_size} people</span>
          <span className="inline-flex items-center gap-1"><Clock size={13} /> {labelOf(TIME_COMMITMENT_OPTIONS, data.time_commitment)}</span>
          {data.end_date && <span className="inline-flex items-center gap-1"><Calendar size={13} /> {data.end_date}</span>}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const CreateProject = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [draft] = useState(readDraft);
  const [data, setData] = useState(draft?.data || INITIAL);
  const [step, setStep] = useState(draft?.step || 0);
  const [draftBanner, setDraftBanner] = useState(Boolean(draft));
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const [skills, setSkills] = useState([]);
  const [skillsLoading, setSkillsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get('/users/skills/')
      .then((res) => !cancelled && setSkills(Array.isArray(res.data) ? res.data : res.data.results || []))
      .catch(() => {})
      .finally(() => !cancelled && setSkillsLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => imagePreview && URL.revokeObjectURL(imagePreview), [imagePreview]);

  useEffect(() => {
    if (!created) return undefined;
    const t = setTimeout(() => navigate(`/projects/${created.id}`), 1800);
    return () => clearTimeout(t);
  }, [created, navigate]);

  // Save the draft as the person types
  useEffect(() => {
    if (!created) writeDraft(data, step);
  }, [data, step, created]);

  // Phone preview sheet: lock page scroll and close on Escape
  useEffect(() => {
    if (!previewOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setPreviewOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [previewOpen]);

  const set = (name, value) => {
    setData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const onInput = (e) => set(e.target.name, e.target.value);
  const toggleIn = (name, value) =>
    set(name, data[name].includes(value) ? data[name].filter((v) => v !== value) : [...data[name], value]);

  const pickImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErrors((p) => ({ ...p, image: 'Please choose an image file.' }));
    if (file.size > 5 * 1024 * 1024) return setErrors((p) => ({ ...p, image: 'Image must be smaller than 5 MB.' }));
    setErrors((p) => ({ ...p, image: undefined }));
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const startOver = () => {
    setData(INITIAL);
    setStep(0);
    setErrors({});
    setDraftBanner(false);
    clearDraft();
  };

  /* --------------------------- validation --------------------------- */
  const validateStep = (index) => {
    const e = {};
    if (index === 0) {
      if (data.title.trim().length < 3) e.title = 'Give your project a title (at least 3 characters).';
      if (!data.short_description.trim()) e.short_description = 'Add a short description so people know what it is.';
    }
    if (index === 1 && data.start_date && data.end_date && data.end_date < data.start_date) {
      e.end_date = 'End date cannot be before the start date.';
    }
    return e;
  };

  const goTo = (target) => {
    setDirection(target > step ? 1 : -1);
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const next = () => {
    const e = validateStep(step);
    setErrors(e);
    if (Object.keys(e).length === 0) goTo(step + 1);
  };

  const back = () => goTo(step - 1);

  /* ----------------------------- submit ----------------------------- */
  const buildPayload = () => {
    const base = { ...data, team_size: Number(data.team_size) || 1 };
    if (!imageFile) {
      return { ...base, start_date: data.start_date || null, end_date: data.end_date || null };
    }
    const fd = new FormData();
    Object.entries(base).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        // Serialize arrays as JSON string for proper parsing by DRF
        fd.append(key, JSON.stringify(value));
      } else if (typeof value === 'boolean') {
        // Send booleans as JSON-compatible strings
        fd.append(key, value ? 'true' : 'false');
      } else if (value !== '' && value !== null) {
        fd.append(key, value);
      }
      // Skip empty strings and null values (they'll use defaults or be optional)
    });
    fd.append('image', imageFile);
    return fd;
  };

  const submit = async () => {
    // re-check every step before sending
    for (let i = 0; i < 3; i += 1) {
      const e = validateStep(i);
      if (Object.keys(e).length) {
        setErrors(e);
        goTo(i);
        return;
      }
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      const project = await dispatch(createProject(buildPayload())).unwrap();
      // Refresh profile to include the new project in owned_projects
      await dispatch(fetchProfile()).unwrap();
      clearDraft();
      setCreated(project);
    } catch (err) {
      const fieldErrors = {};
      let firstStep = null;
      let general = '';
      if (err && typeof err === 'object') {
        Object.entries(err).forEach(([field, msg]) => {
          const text = Array.isArray(msg) ? msg.join(' ') : typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
          if (field in FIELD_STEP) {
            fieldErrors[field] = text;
            firstStep = firstStep === null ? FIELD_STEP[field] : Math.min(firstStep, FIELD_STEP[field]);
          } else {
            general += `${text} `;
          }
        });
      }
      setErrors(fieldErrors);
      setSubmitError(general.trim() || (firstStep === null ? 'Could not create the project. Please try again.' : 'Please fix the highlighted fields.'));
      if (firstStep !== null && firstStep !== step) goTo(firstStep);
    } finally {
      setSubmitting(false);
    }
  };

  const isLast = step === STEPS.length - 1;
  const canAutoFocus = typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches;

  /* ------------------------------ success ------------------------------ */
  if (created) {
    return (
      <div className="dc-fresh flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <motion.div
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14 }}
          className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-brand text-white shadow-lg2"
        >
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M5 13l4 4L19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 0.5 }} />
          </svg>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-8 text-3xl font-extrabold tracking-tight text-slate-900">
          Project created
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-2 max-w-sm text-slate-500 [overflow-wrap:anywhere]">
          <strong className="text-slate-800">{created.title}</strong> is live. Taking you there...
        </motion.p>
        <button type="button" onClick={() => navigate(`/projects/${created.id}`)} className="btn-solid mt-6 rounded-full px-6 py-3 text-sm font-semibold">
          Open project now
        </button>
      </div>
    );
  }

  /* ------------------------------- steps ------------------------------- */
  const tips = [
    { done: Boolean(imageFile), text: 'Add a cover image' },
    { done: data.full_description.trim().length >= 80, text: 'Write a full description' },
    { done: data.technology_ids.length > 0, text: 'Pick the technologies you use' },
    { done: data.roles_needed.length > 0, text: 'Say which roles you need' },
    { done: Boolean(data.github_url.trim()), text: 'Link your GitHub repository' },
  ];

  const stepContent = [
    // 0 — basics
    <div key="basics" className="space-y-7">
      <div>
        <Label htmlFor="title">Project title</Label>
        <input id="title" name="title" value={data.title} onChange={onInput} maxLength={120} placeholder="Ex: DevConnect, a network for developers" className={`${inputClasses} font-medium`} autoFocus={canAutoFocus} />
        <div className="mt-1 flex justify-between"><FieldError message={errors.title} /><span className="ml-auto text-xs text-slate-400">{data.title.length}/120</span></div>
      </div>

      <div>
        <Label htmlFor="short_description" hint="One or two sentences. This is what people see in the project list.">Short description</Label>
        <textarea id="short_description" name="short_description" value={data.short_description} onChange={onInput} maxLength={300} rows={3} placeholder="What are you building, and who is it for?" className={inputClasses} />
        <div className="mt-1 flex justify-between"><FieldError message={errors.short_description} /><span className="ml-auto text-xs text-slate-400">{data.short_description.length}/300</span></div>
      </div>

      <div>
        <Label>Category</Label>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {CATEGORY_OPTIONS.map((o) => {
            const Icon = o.icon;
            const active = data.category === o.value;
            return (
              <motion.button
                key={o.value}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => set('category', o.value)}
                aria-pressed={active}
                className={`relative flex !min-h-0 min-w-0 flex-col items-start gap-2.5 rounded-2xl border p-3 text-left text-[13px] font-semibold leading-snug outline-none transition-colors sm:flex-row sm:items-center sm:gap-3 sm:px-3.5 sm:py-3 sm:text-sm ${
                  active
                    ? 'border-brand bg-brand-light text-brand-dark shadow-[0_0_0_3px_rgba(8,166,184,0.12)]'
                    : 'border-slate-200 bg-white text-slate-600 [@media(hover:hover)]:hover:border-brand/40 [@media(hover:hover)]:hover:bg-slate-50'
                }`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${active ? 'bg-brand text-white' : 'bg-slate-100 text-slate-500'}`}>
                  <Icon size={18} />
                </span>
                <span className="block w-full min-w-0 break-words sm:pr-4">{o.label}</span>
                {active && (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      <div>
        <Label optional hint="A cover picture makes your project stand out. Max 5 MB.">Cover image</Label>
        {imagePreview ? (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200">
            <img src={imagePreview} alt="Cover preview" className="h-44 w-full object-cover sm:h-48" />
            <button type="button" onClick={() => { setImageFile(null); setImagePreview(''); }} aria-label="Remove image" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-md transition-colors hover:bg-white hover:text-red-600">
              <X size={18} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pickImage(e.dataTransfer.files?.[0]); }}
            className={`flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors sm:py-9 ${
              dragging ? 'border-brand bg-brand-light' : 'border-slate-300 bg-slate-50/60 hover:border-brand hover:bg-brand-light/50'
            }`}
          >
            <ImagePlus size={28} className="text-brand" />
            <span className="text-sm font-semibold text-slate-700">
              <span className="hidden sm:inline">Click to upload or drag an image here</span>
              <span className="sm:hidden">Tap to add a cover image</span>
            </span>
            <span className="text-xs text-slate-500">PNG, JPG or WebP</span>
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ''; }} />
        <FieldError message={errors.image} />
      </div>
    </div>,

    // 1 — details
    <div key="details" className="space-y-7">
      <div>
        <Label htmlFor="full_description" optional hint="Goals, features, the problem you solve, how contributors can help.">Full description</Label>
        <textarea id="full_description" name="full_description" value={data.full_description} onChange={onInput} rows={8} placeholder="Describe your project in detail..." className={inputClasses} />
        <div className="mt-1 flex justify-between"><FieldError message={errors.full_description} /><span className="ml-auto text-xs text-slate-400">{data.full_description.length} characters</span></div>
      </div>

      <div>
        <Label>Project stage</Label>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {STATUS_OPTIONS.map((o) => (
            <motion.button
              key={o.value}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => set('status', o.value)}
              aria-pressed={data.status === o.value}
              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors sm:block ${data.status === o.value ? 'border-brand bg-brand-light' : 'border-slate-200 hover:border-brand/40 hover:bg-slate-50'}`}
            >
              <span className={`block text-sm font-bold ${data.status === o.value ? 'text-brand-dark' : 'text-slate-800'}`}>{o.label}</span>
              <span className="text-xs text-slate-500">{o.hint}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <div>
        <Label>Difficulty</Label>
        <Segmented options={DIFFICULTY_OPTIONS} value={data.difficulty} onChange={(v) => set('difficulty', v)} />
      </div>

      <div>
        <Label optional>Tags</Label>
        <TagInput tags={data.tags} onChange={(v) => set('tags', v)} />
        <FieldError message={errors.tags} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
        <div>
          <Label htmlFor="start_date" optional>Start date</Label>
          <input id="start_date" name="start_date" type="date" value={data.start_date} onChange={onInput} className={inputClasses} />
          <FieldError message={errors.start_date} />
        </div>
        <div>
          <Label htmlFor="end_date" optional>Expected completion</Label>
          <input id="end_date" name="end_date" type="date" value={data.end_date} min={data.start_date || undefined} onChange={onInput} className={inputClasses} />
          <FieldError message={errors.end_date} />
        </div>
      </div>
    </div>,

    // 2 — team & tech
    <div key="team" className="space-y-8">
      <div>
        <Label hint="Pick the technologies this project is built with.">Technologies</Label>
        <ChipPicker options={skills} loading={skillsLoading} selected={data.technology_ids} onToggle={(id) => toggleIn('technology_ids', id)} placeholder="Search technologies (React, Django...)" />
        <FieldError message={errors.technology_ids || errors.technologies} />
      </div>

      <div>
        <Label hint="Skills a collaborator should have.">Required skills</Label>
        <ChipPicker options={skills} loading={skillsLoading} selected={data.required_skill_ids} onToggle={(id) => toggleIn('required_skill_ids', id)} placeholder="Search skills..." />
        <FieldError message={errors.required_skill_ids || errors.required_skills} />
      </div>

      <div>
        <Label hint="Which roles are you looking for?">Roles needed</Label>
        <div className="flex flex-wrap gap-2">
          {ROLE_OPTIONS.map((o) => {
            const active = data.roles_needed.includes(o.value);
            return (
              <motion.button
                key={o.value}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => toggleIn('roles_needed', o.value)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors sm:py-1.5 ${
                  active ? 'border-brand bg-brand-light text-brand-dark' : 'border-slate-200 text-slate-600 hover:border-brand/40 hover:bg-slate-50'
                }`}
              >
                {active && <Check size={14} />} {o.label}
              </motion.button>
            );
          })}
        </div>
        <FieldError message={errors.roles_needed} />
      </div>

      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 sm:gap-6">
        <div>
          <Label hint="Including you">Team size</Label>
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-2 sm:justify-start sm:gap-4 sm:border-0 sm:p-0">
            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => set('team_size', Math.max(1, Number(data.team_size) - 1))} aria-label="Fewer people" className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-brand hover:bg-brand-light sm:h-10 sm:w-10">
              <Minus size={18} />
            </motion.button>
            <span className="w-14 text-center text-2xl font-extrabold text-slate-900">{data.team_size}</span>
            <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => set('team_size', Math.min(50, Number(data.team_size) + 1))} aria-label="More people" className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:border-brand hover:bg-brand-light sm:h-10 sm:w-10">
              <Plus size={18} />
            </motion.button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            {Array.from({ length: Math.min(Number(data.team_size), 16) }).map((_, i) => (
              <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} className={`h-3 w-3 rounded-full ${i === 0 ? 'bg-brand' : 'bg-slate-300'}`} />
            ))}
          </div>
          <FieldError message={errors.team_size} />
        </div>

        <div>
          <Label>Time commitment</Label>
          <div className="space-y-2">
            {TIME_COMMITMENT_OPTIONS.map((o) => (
              <motion.button
                key={o.value}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => set('time_commitment', o.value)}
                aria-pressed={data.time_commitment === o.value}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors sm:py-2.5 ${data.time_commitment === o.value ? 'border-brand bg-brand-light' : 'border-slate-200 hover:border-brand/40 hover:bg-slate-50'}`}
              >
                <span className="text-sm font-semibold text-slate-800">{o.label}</span>
                <span className="text-xs text-slate-500">{o.hint}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={data.is_open}
        onClick={() => set('is_open', !data.is_open)}
        className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 px-4 py-4 text-left transition-colors hover:bg-slate-50 sm:px-5"
      >
        <span>
          <span className="block text-sm font-bold text-slate-900">Accept join requests</span>
          <span className="text-xs text-slate-500">Developers can ask to join your team from the project page.</span>
        </span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${data.is_open ? 'bg-brand' : 'bg-slate-300'}`}>
          <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 30 }} className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${data.is_open ? 'right-1' : 'left-1'}`} />
        </span>
      </button>
    </div>,

    // 3 — links & launch
    <div key="launch" className="space-y-7">
      <div className="space-y-5 sm:space-y-4">
        <div>
          <Label htmlFor="github_url" optional>GitHub repository</Label>
          <div className="relative"><GithubIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="github_url" name="github_url" type="url" inputMode="url" value={data.github_url} onChange={onInput} placeholder="https://github.com/you/project" className={`${inputClasses} pl-10`} /></div>
          <FieldError message={errors.github_url} />
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <div>
            <Label htmlFor="live_url" optional>Live website</Label>
            <div className="relative"><Globe size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="live_url" name="live_url" type="url" inputMode="url" value={data.live_url} onChange={onInput} placeholder="https://your-project.com" className={`${inputClasses} pl-10`} /></div>
            <FieldError message={errors.live_url} />
          </div>
          <div>
            <Label htmlFor="demo_url" optional>Demo or video</Label>
            <div className="relative"><PlayCircle size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="demo_url" name="demo_url" type="url" inputMode="url" value={data.demo_url} onChange={onInput} placeholder="https://youtu.be/..." className={`${inputClasses} pl-10`} /></div>
            <FieldError message={errors.demo_url} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-slate-50 to-brand-light/50 p-4 sm:p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><Eye size={16} className="text-brand" /> Summary</h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-0 text-sm sm:grid-cols-2">
          {[
            ['Title', data.title || 'Not set'],
            ['Category', labelOf(CATEGORY_OPTIONS, data.category)],
            ['Stage', labelOf(STATUS_OPTIONS, data.status)],
            ['Difficulty', labelOf(DIFFICULTY_OPTIONS, data.difficulty)],
            ['Technologies', data.technology_ids.length || 'None'],
            ['Required skills', data.required_skill_ids.length || 'None'],
            ['Roles needed', data.roles_needed.length || 'None'],
            ['Team size', `${data.team_size} ${Number(data.team_size) === 1 ? 'person' : 'people'}`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-slate-200/70 py-2">
              <dt className="shrink-0 text-slate-500">{k}</dt>
              <dd className="truncate text-right font-semibold text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <h3 className="mb-2.5 text-sm font-bold text-slate-900">Make it stand out</h3>
        <ul className="space-y-2">
          {tips.map((t) => (
            <li key={t.text} className="flex items-center gap-2.5 text-sm">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${t.done ? 'bg-emerald-500 text-white' : 'border border-slate-300 text-transparent'}`}><Check size={12} strokeWidth={3} /></span>
              <span className={t.done ? 'text-slate-400 line-through' : 'text-slate-600'}>{t.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {submitError && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {submitError}
        </motion.div>
      )}
    </div>,
  ];

  const primaryButton = (extra = '') => (isLast ? (
    <button type="button" onClick={submit} disabled={submitting} className={`btn-3d inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold ${extra}`}>
      {submitting ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />}
      {submitting ? 'Creating...' : 'Create project'}
    </button>
  ) : (
    <button type="button" onClick={next} className={`btn-3d inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-semibold ${extra}`}>
      Continue <ArrowRight size={16} />
    </button>
  ));

  return (
    <div className="dc-fresh pb-28 sm:pb-0">
      {/* ---------------- Phone: compact top bar with progress ---------------- */}
      <div className="sticky top-14 z-30 -mx-4 mb-5 border-b border-slate-200/70 bg-white/90 px-4 pb-3 pt-2.5 backdrop-blur-xl sm:hidden">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => (step > 0 ? back() : navigate('/projects'))} aria-label={step > 0 ? 'Previous step' : 'Back to projects'} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-slate-700 active:bg-slate-100">
            <ChevronLeft size={24} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-bold text-slate-900">New project</p>
            <p className="text-xs text-slate-500">Step {step + 1} of {STEPS.length}: {STEPS[step].title}</p>
          </div>
          <button type="button" onClick={() => setPreviewOpen(true)} aria-label="Preview project card" className="-mr-1 inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-dark active:bg-brand-light">
            <Eye size={18} /> Preview
          </button>
        </div>
        <div className="mt-2.5 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Form progress">
          {STEPS.map((s, i) => (
            <button
              key={s.key}
              type="button"
              disabled={i >= step}
              onClick={() => i < step && goTo(i)}
              aria-label={`Go to ${s.title}`}
              className="!min-h-0 flex-1 py-1.5 disabled:cursor-default"
            >
              <span className={`block h-1.5 rounded-full transition-colors ${i <= step ? 'bg-brand' : 'bg-slate-200'}`} />
            </button>
          ))}
        </div>
      </div>

      {/* ---------------- Tablet / desktop: hero ---------------- */}
      <section className="relative mb-8 hidden overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-900 to-[#06424b] px-10 py-9 text-white shadow-lg2 sm:block">
        <div
          className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="orb -left-10 -top-16 h-56 w-56 bg-brand" />
        <div className="orb -bottom-24 left-1/3 h-64 w-64 bg-indigo-500" style={{ animationDelay: '-4s' }} />
        <div className="relative z-10 flex items-center justify-between gap-8">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur">
              <Rocket size={13} /> New project &middot; Step {step + 1} of {STEPS.length}
            </span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                <h1 className="mt-4 text-4xl font-extrabold tracking-tight">{STEPS[step].heading}</h1>
                <p className="mt-2 text-base text-slate-300">{STEPS[step].blurb}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="hidden shrink-0 pr-6 md:block">
            <div className="cube-scene relative flex h-[150px] w-[150px] items-center justify-center">
              <div className="orbit-ring" />
              <div className="cube" style={{ '--s': '72px' }}>
                {['New', '{ }', 'Git', 'API', 'UI', 'Go'].map((t) => (
                  <div key={t} className="cube-face">{t}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {draftBanner && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand-light px-4 py-3 text-sm text-brand-dark">
          <span>We restored your unfinished project.</span>
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={startOver} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-semibold hover:bg-white/60"><RotateCcw size={14} /> Start over</button>
            <button type="button" onClick={() => setDraftBanner(false)} aria-label="Dismiss" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/60"><X size={15} /></button>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {/* Tablet / desktop stepper */}
          <div className="relative mb-8 hidden items-start justify-between sm:flex">
            <div className="absolute left-[8%] right-[8%] top-5 h-1 rounded-full bg-slate-200" />
            <motion.div
              className="absolute left-[8%] top-5 h-1 rounded-full bg-gradient-to-r from-brand to-indigo-500"
              initial={false}
              animate={{ width: `${(step / (STEPS.length - 1)) * 84}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const done = i < step;
              const active = i === step;
              return (
                <button
                  key={s.key}
                  type="button"
                  disabled={i > step}
                  onClick={() => i < step && goTo(i)}
                  className="relative z-10 flex w-1/4 flex-col items-center gap-2 disabled:cursor-default"
                >
                  <motion.span
                    animate={{ scale: active ? 1.12 : 1 }}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                      done ? 'border-brand bg-brand text-white' : active ? 'border-brand bg-white text-brand shadow-[0_0_0_6px_rgba(8,166,184,0.15)]' : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {done ? <Check size={18} /> : <Icon size={18} />}
                  </motion.span>
                  <span className={`text-xs font-semibold ${active ? 'text-brand-dark' : done ? 'text-slate-700' : 'text-slate-400'}`}>{s.title}</span>
                </button>
              );
            })}
          </div>

          {/* Step panel: a card on larger screens, open page on phones */}
          <div className="sm:rounded-3xl sm:border sm:border-slate-200/80 sm:bg-white sm:p-8 sm:shadow-card">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-xl">
                <span className="sm:hidden">{STEPS[step].heading}</span>
                <span className="hidden sm:inline">{STEPS[step].title}</span>
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                <span className="sm:hidden">{STEPS[step].blurb}</span>
                <span className="hidden sm:inline">Step {step + 1} of {STEPS.length}</span>
              </p>
            </div>

            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 36 * direction }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -36 * direction }}
                transition={{ duration: 0.22 }}
              >
                {stepContent[step]}
              </motion.div>
            </AnimatePresence>

            {/* Tablet / desktop buttons */}
            <div className="mt-8 hidden items-center justify-between border-t border-slate-100 pt-6 sm:flex">
              {step > 0 ? (
                <button type="button" onClick={back} className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100">
                  <ArrowLeft size={16} /> Back
                </button>
              ) : <span />}
              {primaryButton(isLast ? 'px-7 py-2.5' : 'px-6 py-2.5')}
            </div>
          </div>
        </div>

        {/* Live preview beside the form (tablet and desktop) */}
        <aside className="hidden sm:block lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-500"><Eye size={14} /> Live preview</p>
          <PreviewCard data={data} imagePreview={imagePreview} skills={skills} />
        </aside>
      </div>

      {/* ---------------- Phone: action bar pinned to the bottom ---------------- */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:hidden">
        <div className="flex gap-3">
          {step > 0 && (
            <button type="button" onClick={back} className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 active:bg-slate-100">
              <ArrowLeft size={16} /> Back
            </button>
          )}
          {primaryButton('h-12 flex-1')}
        </div>
      </div>

      {/* ---------------- Phone: preview sheet ---------------- */}
      {createPortal(
        <AnimatePresence>
          {previewOpen && (
            <div className="dc-fresh fixed inset-0 z-[95] sm:hidden" role="dialog" aria-modal="true" aria-label="Project preview">
              <motion.button type="button" aria-label="Close preview" className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPreviewOpen(false)} />
              <motion.div
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 32, stiffness: 340 }}
                className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-white shadow-2xl"
              >
                <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-300" />
                <div className="flex items-center justify-between px-5 pb-2 pt-3">
                  <h2 className="text-lg font-bold text-slate-900">Live preview</h2>
                  <button type="button" onClick={() => setPreviewOpen(false)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100"><X size={20} /></button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                  <p className="mb-3 text-sm text-slate-500">This is how your project will look in the project list.</p>
                  <PreviewCard data={data} imagePreview={imagePreview} skills={skills} />
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

export default CreateProject;