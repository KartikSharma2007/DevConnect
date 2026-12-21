import { useEffect, useMemo, useState } from 'react';
import { Plus, X, Loader2, Info } from 'lucide-react';
import axiosInstance from '../../utils/axios';
import { toMonthInput, fromMonthInput } from '../../utils/dates';
import { Field, inputClasses, formatError } from './ui';
import { OrgInput } from './OrgLogo';
import DegreeSelect from './DegreeSelect';
import { normalizeDomain, lookupOrgDomain } from '../../utils/orgLogo';
import {
  ROLE_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
  AVAILABILITY_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  PROFICIENCY_OPTIONS,
} from './options';

/* Shared form wrapper: submit handling, error box, Save / Cancel / Delete buttons */
const FormShell = ({ onSubmit, onDone, onCancel, onDelete, submitLabel = 'Save', children }) => {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit();
      onDone();
    } catch (err) {
      setError(formatError(err) || 'Something went wrong. Please try again.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError('');
    try {
      await onDelete();
      onDone();
    } catch (err) {
      setError(formatError(err) || 'Could not delete.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {children}
      {error && (
        <div className="whitespace-pre-line rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}
      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
        {onDelete && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            className="rounded-full px-4 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
          >
            Delete
          </button>
        )}
        <div className="ml-auto flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-solid inline-flex items-center gap-2 rounded-full px-6 py-2 text-sm font-semibold"
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
};

const useFormState = (initial) => {
  const [data, setData] = useState(initial);
  const bind = (name) => ({
    id: name,
    name,
    value: data[name] ?? '',
    onChange: (e) => setData((prev) => ({ ...prev, [name]: e.target.value })),
  });
  return [data, setData, bind];
};

const Select = ({ options, placeholder, ...props }) => (
  <select {...props} className={inputClasses}>
    <option value="">{placeholder}</option>
    {options.map(([value, label]) => (
      <option key={value} value={value}>{label}</option>
    ))}
  </select>
);

const Counter = ({ value, max }) => (
  <span className="text-right text-xs text-slate-400">{(value || '').length}/{max}</span>
);

/* ------------------------------------------------------------------ */
/* Intro: headline, role, level, location, availability                */
/* ------------------------------------------------------------------ */
export const IntroForm = ({ profile, onSave, onDone, onCancel }) => {
  const [data, , bind] = useFormState({
    headline: profile.headline || '',
    role: profile.role || '',
    experience_level: profile.experience_level || '',
    location: profile.location || '',
    availability: profile.availability || '',
  });

  return (
    <FormShell onSubmit={() => onSave(data)} onDone={onDone} onCancel={onCancel}>
      <Field label="Headline" htmlFor="headline" hint="Example: Full Stack Developer · React & Django · Open to collaborate">
        <input {...bind('headline')} maxLength={120} placeholder="What do you do?" className={inputClasses} />
        <Counter value={data.headline} max={120} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Role" htmlFor="role">
          <Select {...bind('role')} options={ROLE_OPTIONS} placeholder="Select role" />
        </Field>
        <Field label="Experience level" htmlFor="experience_level">
          <Select {...bind('experience_level')} options={EXPERIENCE_LEVEL_OPTIONS} placeholder="Select level" />
        </Field>
      </div>
      <Field label="Location" htmlFor="location">
        <input {...bind('location')} placeholder="City, Country" className={inputClasses} />
      </Field>
      <Field label="Open to" htmlFor="availability" hint="Shown on your profile so people know how to approach you">
        <Select {...bind('availability')} options={AVAILABILITY_OPTIONS} placeholder="Select availability" />
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
export const AboutForm = ({ profile, onSave, onDone, onCancel }) => {
  const [data, , bind] = useFormState({ bio: profile.bio || '' });
  return (
    <FormShell onSubmit={() => onSave(data)} onDone={onDone} onCancel={onCancel}>
      <Field label="About" htmlFor="bio" hint="Tell people who you are, what you build and what you are looking for.">
        <textarea
          {...bind('bio')}
          rows={9}
          maxLength={2000}
          placeholder="I am a developer who loves building..."
          className={inputClasses}
        />
        <Counter value={data.bio} max={2000} />
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
export const LinksForm = ({ profile, onSave, onDone, onCancel }) => {
  const [data, , bind] = useFormState({
    github_url: profile.github_url || '',
    linkedin_url: profile.linkedin_url || '',
    portfolio_url: profile.portfolio_url || '',
    website_url: profile.website_url || '',
  });
  return (
    <FormShell onSubmit={() => onSave(data)} onDone={onDone} onCancel={onCancel}>
      <Field label="GitHub" htmlFor="github_url">
        <input {...bind('github_url')} type="url" placeholder="https://github.com/you" className={inputClasses} />
      </Field>
      <Field label="LinkedIn" htmlFor="linkedin_url">
        <input {...bind('linkedin_url')} type="url" placeholder="https://linkedin.com/in/you" className={inputClasses} />
      </Field>
      <Field label="Portfolio" htmlFor="portfolio_url">
        <input {...bind('portfolio_url')} type="url" placeholder="https://yourportfolio.com" className={inputClasses} />
      </Field>
      <Field label="Website" htmlFor="website_url">
        <input {...bind('website_url')} type="url" placeholder="https://yourwebsite.com" className={inputClasses} />
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
export const ExperienceForm = ({ item, onSave, onDelete, onDone, onCancel }) => {
  const [data, setData, bind] = useFormState({
    title: item?.title || '',
    company: item?.company || '',
    company_domain: item?.company_domain || '',
    employment_type: item?.employment_type || '',
    location: item?.location || '',
    start: toMonthInput(item?.start_date),
    end: toMonthInput(item?.end_date),
    is_current: item?.is_current || false,
    description: item?.description || '',
  });

  const submit = () =>
    onSave({
      title: data.title.trim(),
      company: data.company.trim(),
      company_domain: normalizeDomain(data.company_domain) || lookupOrgDomain(data.company),
      employment_type: data.employment_type,
      location: data.location,
      start_date: fromMonthInput(data.start),
      end_date: data.is_current ? null : fromMonthInput(data.end),
      is_current: data.is_current,
      description: data.description,
    });

  return (
    <FormShell onSubmit={submit} onDone={onDone} onCancel={onCancel} onDelete={onDelete}>
      <Field label="Title" htmlFor="title" required>
        <input {...bind('title')} required maxLength={150} placeholder="Ex: Software Engineer" className={inputClasses} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="company" required>
          <OrgInput
            name="company"
            kind="company"
            required
            value={data.company}
            domain={data.company_domain}
            onChange={({ name, domain }) => setData((p) => ({ ...p, company: name, company_domain: domain }))}
            placeholder="Ex: Unified Mentor"
          />
        </Field>
        <Field label="Employment type" htmlFor="employment_type">
          <Select {...bind('employment_type')} options={EMPLOYMENT_TYPE_OPTIONS} placeholder="Select type" />
        </Field>
      </div>
      <Field label="Location" htmlFor="location">
        <input {...bind('location')} placeholder="Ex: Bengaluru, India (or Remote)" className={inputClasses} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={data.is_current}
          onChange={(e) => setData((p) => ({ ...p, is_current: e.target.checked }))}
          className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
        />
        I am currently working in this role
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="start" required>
          <input {...bind('start')} type="month" required className={inputClasses} />
        </Field>
        <Field label="End date" htmlFor="end">
          <input {...bind('end')} type="month" disabled={data.is_current} className={inputClasses} />
        </Field>
      </div>
      <Field label="Description" htmlFor="description">
        <textarea {...bind('description')} rows={5} maxLength={2000} placeholder="What did you work on? What did you achieve?" className={inputClasses} />
        <Counter value={data.description} max={2000} />
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
// 'YYYY-MM' for this month, to compare with <input type="month"> values
const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const EducationForm = ({ item, onSave, onDelete, onDone, onCancel }) => {
  const [data, setData, bind] = useFormState({
    school: item?.school || '',
    school_domain: item?.school_domain || '',
    degree: item?.degree || '',
    field_of_study: item?.field_of_study || '',
    start: toMonthInput(item?.start_date),
    end: toMonthInput(item?.end_date),
    grade: item?.grade || '',
    description: item?.description || '',
  });

  // A degree is "completed" once its end date has been reached; only then can it have a grade
  const completed = !!data.end && data.end <= currentMonth();

  const submit = () =>
    onSave({
      school: data.school.trim(),
      school_domain: normalizeDomain(data.school_domain) || lookupOrgDomain(data.school),
      degree: data.degree,
      field_of_study: data.field_of_study,
      start_date: fromMonthInput(data.start),
      end_date: fromMonthInput(data.end),
      grade: completed ? data.grade : '',
      description: data.description,
    });

  return (
    <FormShell onSubmit={submit} onDone={onDone} onCancel={onCancel} onDelete={onDelete}>
      <Field label="School / University" htmlFor="school" required>
        <OrgInput
          name="school"
          kind="school"
          required
          value={data.school}
          domain={data.school_domain}
          onChange={({ name, domain }) => setData((p) => ({ ...p, school: name, school_domain: domain }))}
          placeholder="Ex: Chandigarh University"
        />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Degree" htmlFor="degree">
          <DegreeSelect value={data.degree} onChange={(degree) => setData((p) => ({ ...p, degree }))} />
        </Field>
        <Field label="Field of study" htmlFor="field_of_study">
          <input {...bind('field_of_study')} maxLength={150} placeholder="Ex: Computer Science" className={inputClasses} />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="start">
          <input {...bind('start')} type="month" className={inputClasses} />
        </Field>
        <Field label="End date (or expected)" htmlFor="end">
          <input {...bind('end')} type="month" className={inputClasses} />
        </Field>
      </div>
      {completed ? (
        <Field label="Grade" htmlFor="grade" hint="Your final result, e.g. 8.5 CGPA or 82%">
          <input {...bind('grade')} maxLength={50} placeholder="Ex: 8.5 CGPA" className={inputClasses} />
        </Field>
      ) : (
        <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-500">
          <Info size={16} className="mt-0.5 shrink-0 text-slate-400" />
          {data.end
            ? 'This degree is still ongoing, so there is no grade yet. You can add it after the end date has passed.'
            : 'Add the end date (or expected end date). The grade field appears once the degree is completed.'}
        </p>
      )}
      <Field label="Activities and description" htmlFor="description">
        <textarea {...bind('description')} rows={4} maxLength={1000} className={inputClasses} />
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
export const ProjectForm = ({ item, onSave, onDelete, onDone, onCancel }) => {
  const [data, setData, bind] = useFormState({
    title: item?.title || '',
    description: item?.description || '',
    technologies: (item?.technologies || []).join(', '),
    project_url: item?.project_url || '',
    repo_url: item?.repo_url || '',
    start: toMonthInput(item?.start_date),
    end: toMonthInput(item?.end_date),
  });
  const [image, setImage] = useState(null); // File object for new upload
  const [imagePreview, setImagePreview] = useState(item?.image || null); // URL string for preview
  const [imageError, setImageError] = useState('');

  useEffect(() => {
    if (item?.image) {
      setImagePreview(item.image);
    }
  }, [item]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImage(null);
      // If there was an existing image, keep showing it
      if (!item?.image) setImagePreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setImageError('Please choose an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError('Image must be smaller than 5 MB.');
      return;
    }
    setImageError('');
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
    if (item?.image) {
      // Mark for deletion by setting to empty string
      setData((prev) => ({ ...prev, _removeImage: true }));
    }
  };

  const submit = () => {
    const formData = new FormData();
    formData.append('title', data.title.trim());
    formData.append('description', data.description);
    formData.append('technologies', JSON.stringify(data.technologies.split(',').map((t) => t.trim()).filter(Boolean)));
    formData.append('project_url', data.project_url);
    formData.append('repo_url', data.repo_url);
    formData.append('start_date', fromMonthInput(data.start));
    formData.append('end_date', fromMonthInput(data.end));

    if (data._removeImage) {
      formData.append('image', '');
    } else if (image) {
      formData.append('image', image);
    }

    onSave(formData);
  };

  return (
    <FormShell onSubmit={submit} onDone={onDone} onCancel={onCancel} onDelete={onDelete}>
      <Field label="Project name" htmlFor="title" required>
        <input {...bind('title')} required maxLength={150} placeholder="Ex: DevConnect" className={inputClasses} />
      </Field>
      <Field label="Description" htmlFor="description">
        <textarea {...bind('description')} rows={5} maxLength={2000} placeholder="What does it do? What was your role?" className={inputClasses} />
        <Counter value={data.description} max={2000} />
      </Field>
      <Field label="Technologies used" htmlFor="technologies" hint="Separate with commas — React, Django, PostgreSQL">
        <input {...bind('technologies')} placeholder="React, Django, PostgreSQL" className={inputClasses} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Live project link" htmlFor="project_url">
          <input {...bind('project_url')} type="url" placeholder="https://..." className={inputClasses} />
        </Field>
        <Field label="Source code link" htmlFor="repo_url">
          <input {...bind('repo_url')} type="url" placeholder="https://github.com/..." className={inputClasses} />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Start date" htmlFor="start">
          <input {...bind('start')} type="month" className={inputClasses} />
        </Field>
        <Field label="End date" htmlFor="end">
          <input {...bind('end')} type="month" className={inputClasses} />
        </Field>
      </div>
      <Field label="Project image" htmlFor="image" hint="Upload a screenshot or banner image (optional, max 5MB)">
        <div className="space-y-2">
          {imagePreview && (
            <div className="relative group">
              <img src={imagePreview} alt="Preview" className="h-32 w-auto rounded-xl object-cover border border-slate-200" />
              <button
                type="button"
                onClick={removeImage}
                className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Remove image"
              >
                <X size={14} />
              </button>
            </div>
          )}
          <input
            type="file"
            id="image"
            accept="image/*"
            onChange={handleImageChange}
            className={`${inputClasses} ${imagePreview ? 'hidden' : ''}`}
            disabled={!!imagePreview}
          />
          {imagePreview && (
            <button
              type="button"
              onClick={removeImage}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <X size={14} /> Remove image
            </button>
          )}
          {imageError && <p className="text-sm text-red-600">{imageError}</p>}
        </div>
      </Field>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
export const CertificationForm = ({ item, onSave, onDelete, onDone, onCancel }) => {
  const [data, setData, bind] = useFormState({
    name: item?.name || '',
    issuing_organization: item?.issuing_organization || '',
    issuer_domain: item?.issuer_domain || '',
    issue: toMonthInput(item?.issue_date),
    expiry: toMonthInput(item?.expiry_date),
    credential_id: item?.credential_id || '',
    credential_url: item?.credential_url || '',
  });

  const submit = () =>
    onSave({
      name: data.name.trim(),
      issuing_organization: data.issuing_organization.trim(),
      issuer_domain: normalizeDomain(data.issuer_domain) || lookupOrgDomain(data.issuing_organization),
      issue_date: fromMonthInput(data.issue),
      expiry_date: fromMonthInput(data.expiry),
      credential_id: data.credential_id,
      credential_url: data.credential_url,
    });

  return (
    <FormShell onSubmit={submit} onDone={onDone} onCancel={onCancel} onDelete={onDelete}>
      <Field label="Name" htmlFor="name" required>
        <input {...bind('name')} required maxLength={150} placeholder="Ex: AWS Certified Solutions Architect" className={inputClasses} />
      </Field>
      <Field label="Issuing organization" htmlFor="issuing_organization" required>
        <OrgInput
          name="issuing_organization"
          kind="company"
          required
          value={data.issuing_organization}
          domain={data.issuer_domain}
          onChange={({ name, domain }) => setData((p) => ({ ...p, issuing_organization: name, issuer_domain: domain }))}
          placeholder="Ex: Coursera, NPTEL, Amazon Web Services"
        />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Issue date" htmlFor="issue">
          <input {...bind('issue')} type="month" className={inputClasses} />
        </Field>
        <Field label="Expiration date" htmlFor="expiry" hint="Leave empty if it does not expire">
          <input {...bind('expiry')} type="month" className={inputClasses} />
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Credential ID" htmlFor="credential_id">
          <input {...bind('credential_id')} maxLength={100} className={inputClasses} />
        </Field>
        <Field label="Credential URL" htmlFor="credential_url">
          <input {...bind('credential_url')} type="url" placeholder="https://..." className={inputClasses} />
        </Field>
      </div>
    </FormShell>
  );
};

/* ------------------------------------------------------------------ */
/* Pick skills / interests from the catalogue (changes save instantly) */
/* ------------------------------------------------------------------ */
export const CatalogManager = ({
  catalogUrl,
  current, // [{ id (catalogue id), name, proficiency? }]
  withProficiency = false,
  onAdd, // (catalogueId, proficiency) => Promise
  onRemove, // (catalogueId) => Promise
  noun = 'skill',
}) => {
  const [catalog, setCatalog] = useState([]);
  const [query, setQuery] = useState('');
  const [proficiency, setProficiency] = useState('intermediate');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get(catalogUrl)
      .then((res) => {
        if (!cancelled) setCatalog(Array.isArray(res.data) ? res.data : res.data.results || []);
      })
      .catch(() => !cancelled && setError(`Could not load the ${noun} list.`));
    return () => {
      cancelled = true;
    };
  }, [catalogUrl, noun]);

  const selectedIds = useMemo(() => new Set(current.map((c) => c.id)), [current]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog
      .filter((c) => !selectedIds.has(c.id) && (!q || c.name.toLowerCase().includes(q)))
      .slice(0, 30);
  }, [catalog, query, selectedIds]);

  const run = async (id, fn) => {
    setBusyId(id);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(formatError(err) || 'Something went wrong.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Your {noun}s ({current.length})</h3>
        {current.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing added yet — pick from the list below.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {current.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-light py-1 pl-3 pr-1.5 text-sm font-medium text-brand-dark"
              >
                {c.name}
                {c.proficiency && <span className="text-xs capitalize text-brand-dark/60">· {c.proficiency}</span>}
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => run(c.id, () => onRemove(c.id))}
                  aria-label={`Remove ${c.name}`}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-brand-dark/60 transition-colors hover:bg-white hover:text-red-600 disabled:opacity-50"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${noun}s...`}
            className={inputClasses}
          />
          {withProficiency && (
            <select
              value={proficiency}
              onChange={(e) => setProficiency(e.target.value)}
              className={`${inputClasses} sm:w-44`}
              aria-label="Proficiency"
            >
              {PROFICIENCY_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          )}
        </div>

        <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
          {matches.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busyId === c.id}
              onClick={() => run(c.id, () => onAdd(c.id, proficiency))}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-700 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark disabled:opacity-50"
            >
              <Plus size={13} /> {c.name}
            </button>
          ))}
          {matches.length === 0 && (
            <p className="text-sm text-slate-400">
              {catalog.length === 0 ? 'Loading...' : `No ${noun} found`}
            </p>
          )}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
};