// Logo helpers for companies, schools and skills (LinkedIn-style auto logos).
//
//  * Companies / schools: the profile stores the organisation's website domain.
//    The logo is loaded from that domain. While typing, suggestions come from a
//    built-in directory plus a live Wikidata search (free, no API key).
//  * Skills: tech logos come from the Simple Icons CDN, matched by skill name.
//
// Optional: set VITE_LOGO_DEV_TOKEN (free key from logo.dev) for sharper, real
// logos instead of favicons.

const LOGO_DEV_TOKEN = import.meta.env?.VITE_LOGO_DEV_TOKEN;

/* ------------------------------------------------------------------ */
/* Domains                                                              */
/* ------------------------------------------------------------------ */

// 'https://www.Example.com/path' -> 'example.com'
export const normalizeDomain = (value) => {
  let v = String(value || '').trim().toLowerCase();
  if (!v) return '';
  v = v.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) ? v.slice(0, 120) : '';
};

export const logoUrl = (domain) => {
  const d = normalizeDomain(domain);
  if (!d) return '';
  if (LOGO_DEV_TOKEN) return `https://img.logo.dev/${d}?token=${LOGO_DEV_TOKEN}&size=128&format=png&fallback=404`;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=128`;
};

/* ------------------------------------------------------------------ */
/* Built-in directory (instant suggestions + logos for common names)    */
/* ------------------------------------------------------------------ */

// [display name, domain, kind] — kind: 'school' | 'company'
const DIRECTORY = [
  // Schools — India
  ['Chandigarh University', 'cuchd.in', 'school'],
  ['Lovely Professional University', 'lpu.in', 'school'],
  ['Panjab University', 'puchd.ac.in', 'school'],
  ['Punjab Technical University', 'ptu.ac.in', 'school'],
  ['Thapar Institute of Engineering and Technology', 'thapar.edu', 'school'],
  ['Chitkara University', 'chitkara.edu.in', 'school'],
  ['Amity University', 'amity.edu', 'school'],
  ['Manipal Institute of Technology', 'manipal.edu', 'school'],
  ['Vellore Institute of Technology', 'vit.ac.in', 'school'],
  ['SRM Institute of Science and Technology', 'srmist.edu.in', 'school'],
  ['Birla Institute of Technology and Science, Pilani', 'bits-pilani.ac.in', 'school'],
  ['Delhi Technological University', 'dtu.ac.in', 'school'],
  ['University of Delhi', 'du.ac.in', 'school'],
  ['Jawaharlal Nehru University', 'jnu.ac.in', 'school'],
  ['Anna University', 'annauniv.edu', 'school'],
  ['Symbiosis International University', 'siu.edu.in', 'school'],
  ['Galgotias University', 'galgotiasuniversity.edu.in', 'school'],
  ['Sharda University', 'sharda.ac.in', 'school'],
  ['IIIT Hyderabad', 'iiit.ac.in', 'school'],
  ['IIT Delhi', 'iitd.ac.in', 'school'],
  ['IIT Bombay', 'iitb.ac.in', 'school'],
  ['IIT Madras', 'iitm.ac.in', 'school'],
  ['IIT Kanpur', 'iitk.ac.in', 'school'],
  ['IIT Kharagpur', 'iitkgp.ac.in', 'school'],
  ['IIT Roorkee', 'iitr.ac.in', 'school'],
  ['NIT Trichy', 'nitt.edu', 'school'],
  // Schools — global
  ['Massachusetts Institute of Technology', 'mit.edu', 'school'],
  ['Stanford University', 'stanford.edu', 'school'],
  ['Harvard University', 'harvard.edu', 'school'],
  ['University of California, Berkeley', 'berkeley.edu', 'school'],
  ['Carnegie Mellon University', 'cmu.edu', 'school'],
  ['University of Oxford', 'ox.ac.uk', 'school'],
  ['University of Cambridge', 'cam.ac.uk', 'school'],
  // Companies — India
  ['Unified Mentor', 'unifiedmentor.com', 'company'],
  ['Internshala', 'internshala.com', 'company'],
  ['CodeAlpha', 'codealpha.tech', 'company'],
  ['Tata Consultancy Services', 'tcs.com', 'company'],
  ['Infosys', 'infosys.com', 'company'],
  ['Wipro', 'wipro.com', 'company'],
  ['HCLTech', 'hcltech.com', 'company'],
  ['Tech Mahindra', 'techmahindra.com', 'company'],
  ['Cognizant', 'cognizant.com', 'company'],
  ['Zomato', 'zomato.com', 'company'],
  ['Swiggy', 'swiggy.com', 'company'],
  ['Flipkart', 'flipkart.com', 'company'],
  ['Paytm', 'paytm.com', 'company'],
  ['PhonePe', 'phonepe.com', 'company'],
  ['Razorpay', 'razorpay.com', 'company'],
  ['Zoho', 'zoho.com', 'company'],
  ['Freshworks', 'freshworks.com', 'company'],
  ['Myntra', 'myntra.com', 'company'],
  ['upGrad', 'upgrad.com', 'company'],
  ['Physics Wallah', 'pw.live', 'company'],
  ['Unacademy', 'unacademy.com', 'company'],
  ["BYJU'S", 'byjus.com', 'company'],
  // Companies — global
  ['Google', 'google.com', 'company'],
  ['Microsoft', 'microsoft.com', 'company'],
  ['Amazon', 'amazon.com', 'company'],
  ['Amazon Web Services', 'aws.amazon.com', 'company'],
  ['Meta', 'meta.com', 'company'],
  ['Apple', 'apple.com', 'company'],
  ['Netflix', 'netflix.com', 'company'],
  ['Adobe', 'adobe.com', 'company'],
  ['Atlassian', 'atlassian.com', 'company'],
  ['Salesforce', 'salesforce.com', 'company'],
  ['Oracle', 'oracle.com', 'company'],
  ['IBM', 'ibm.com', 'company'],
  ['Intel', 'intel.com', 'company'],
  ['NVIDIA', 'nvidia.com', 'company'],
  ['Uber', 'uber.com', 'company'],
  ['Airbnb', 'airbnb.com', 'company'],
  ['Spotify', 'spotify.com', 'company'],
  ['Stripe', 'stripe.com', 'company'],
  ['Shopify', 'shopify.com', 'company'],
  ['GitHub', 'github.com', 'company'],
  ['GitLab', 'gitlab.com', 'company'],
  ['LinkedIn', 'linkedin.com', 'company'],
  ['Accenture', 'accenture.com', 'company'],
  ['Capgemini', 'capgemini.com', 'company'],
  ['Deloitte', 'deloitte.com', 'company'],
  ['Coursera', 'coursera.org', 'company'],
  ['Udemy', 'udemy.com', 'company'],
  // Certification issuers
  ['edX', 'edx.org', 'company'],
  ['NPTEL', 'nptel.ac.in', 'company'],
  ['Google Cloud', 'cloud.google.com', 'company'],
  ['Microsoft Learn', 'learn.microsoft.com', 'company'],
  ['Cisco', 'cisco.com', 'company'],
  ['CompTIA', 'comptia.org', 'company'],
  ['freeCodeCamp', 'freecodecamp.org', 'company'],
  ['HackerRank', 'hackerrank.com', 'company'],
  ['LeetCode', 'leetcode.com', 'company'],
  ['Kaggle', 'kaggle.com', 'company'],
  ['GeeksforGeeks', 'geeksforgeeks.org', 'company'],
  ['Coding Ninjas', 'codingninjas.com', 'company'],
  ['Scaler', 'scaler.com', 'company'],
  ['Great Learning', 'mygreatlearning.com', 'company'],
  ['Simplilearn', 'simplilearn.com', 'company'],
  ['DeepLearning.AI', 'deeplearning.ai', 'company'],
  ['The Linux Foundation', 'linuxfoundation.org', 'company'],
  ['Red Hat', 'redhat.com', 'company'],
  ['MongoDB', 'mongodb.com', 'company'],
  ['Postman', 'postman.com', 'company'],
  ['HubSpot', 'hubspot.com', 'company'],
  ['LinkedIn Learning', 'linkedin.com', 'company'],
];

// Short names people actually type
const ALIASES = {
  tcs: 'tcs.com', mit: 'mit.edu', cu: 'cuchd.in', lpu: 'lpu.in', du: 'du.ac.in', vit: 'vit.ac.in',
  srm: 'srmist.edu.in', bits: 'bits-pilani.ac.in', bitspilani: 'bits-pilani.ac.in', aws: 'aws.amazon.com',
  byjus: 'byjus.com', hcl: 'hcltech.com', jnu: 'jnu.ac.in', dtu: 'dtu.ac.in', ptu: 'ptu.ac.in',
  nvidia: 'nvidia.com', facebook: 'meta.com',
};

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');

const DIR_INDEX = new Map(DIRECTORY.map(([name, domain]) => [norm(name), domain]));

// Exact match, then "Chandigarh University, Mohali" style names that contain a known
// organisation. Short names must match exactly so we never guess a different organisation.
export const lookupOrgDomain = (name) => {
  const key = norm(name);
  if (!key) return '';
  const exact = DIR_INDEX.get(key) || ALIASES[key];
  if (exact) return exact;
  if (key.length < 8) return '';
  for (const [dirKey, domain] of DIR_INDEX) {
    if (dirKey.length >= 8 && (key.includes(dirKey) || (key.length >= 12 && dirKey.includes(key)))) return domain;
  }
  return '';
};

export const directorySuggestions = (query, kind, limit = 6) => {
  const q = norm(query);
  if (q.length < 2) return [];
  const scored = [];
  DIRECTORY.forEach(([name, domain, k]) => {
    const n = norm(name);
    const idx = n.indexOf(q);
    if (idx === -1) return;
    const score = (idx === 0 ? 0 : 10) + (k === kind ? 0 : 5) + n.length / 100;
    scored.push({ score, item: { name, domain, description: k === 'school' ? 'School / University' : 'Company', source: 'directory' } });
  });
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((s) => s.item);
};

/* ------------------------------------------------------------------ */
/* Wikidata search (live suggestions for everything else)               */
/* ------------------------------------------------------------------ */

const WIKIDATA = 'https://www.wikidata.org/w/api.php';
const searchCache = new Map();

const getJson = async (params, signal) => {
  const qs = new URLSearchParams({ format: 'json', origin: '*', ...params });
  const res = await fetch(`${WIKIDATA}?${qs}`, { signal });
  if (!res.ok) throw new Error('Wikidata request failed');
  return res.json();
};

// Returns [{ name, domain, description, source: 'wikidata' }] — only entities that have an official website
export const searchOrganisations = async (query, signal) => {
  const q = String(query || '').trim();
  if (q.length < 3) return [];
  const key = q.toLowerCase();
  if (searchCache.has(key)) return searchCache.get(key);

  const found = await getJson({ action: 'wbsearchentities', search: q, language: 'en', type: 'item', limit: '8' }, signal);
  const hits = found.search || [];
  if (!hits.length) return [];

  const ids = hits.map((h) => h.id).join('|');
  const entities = await getJson({ action: 'wbgetentities', ids, props: 'claims' }, signal);

  const out = [];
  hits.forEach((h) => {
    const claim = entities.entities?.[h.id]?.claims?.P856?.[0]?.mainsnak?.datavalue?.value;
    const domain = normalizeDomain(claim);
    if (domain) out.push({ name: h.label, domain, description: h.description || '', source: 'wikidata' });
  });
  searchCache.set(key, out);
  return out;
};

// Find a domain for an organisation saved without one (older entries). Only accepts a
// Wikidata hit whose name closely matches, and remembers the answer (also "not found").
const RESOLVE_KEY = 'orgDomainCache:v1';
const inflight = new Map();
let memo = null;

const readCache = () => {
  if (memo) return memo;
  try {
    memo = JSON.parse(localStorage.getItem(RESOLVE_KEY) || '{}');
  } catch {
    memo = {};
  }
  return memo;
};
const writeCache = (key, value) => {
  const c = readCache();
  c[key] = value;
  try {
    localStorage.setItem(RESOLVE_KEY, JSON.stringify(c));
  } catch {
    /* storage full or blocked */
  }
};

// undefined = never looked up, '' = looked up and nothing found
export const cachedOrgDomain = (name) => {
  const v = readCache()[norm(name)];
  return v === undefined ? undefined : v;
};

export const resolveOrgDomain = (name) => {
  const key = norm(name);
  if (key.length < 3) return Promise.resolve('');
  const cached = cachedOrgDomain(name);
  if (cached !== undefined) return Promise.resolve(cached);
  if (inflight.has(key)) return inflight.get(key);

  const p = searchOrganisations(name)
    .then((results) => {
      const hit = results.find((r) => {
        const l = norm(r.name);
        return l === key || (Math.min(l.length, key.length) >= 8 && (l.startsWith(key) || key.startsWith(l)));
      });
      const domain = hit?.domain || '';
      writeCache(key, domain);
      return domain;
    })
    .catch(() => '') // network error: don't cache, try again next visit
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
};

/* ------------------------------------------------------------------ */
/* Skill icons (Simple Icons)                                           */
/* ------------------------------------------------------------------ */

// Names whose Simple Icons slug differs from the generic rule
const SKILL_SLUGS = {
  node: 'nodedotjs', nodejs: 'nodedotjs', reactjs: 'react', reactnative: 'react', expressjs: 'express',
  vuejs: 'vuedotjs', angularjs: 'angular', mongo: 'mongodb', postgres: 'postgresql', js: 'javascript',
  ts: 'typescript', aws: 'amazonaws', amazonwebservices: 'amazonaws', gcp: 'googlecloud', azure: 'microsoftazure',
  html: 'html5', html5: 'html5', css: 'css3', css3: 'css3', java: 'openjdk', springboot: 'springboot',
  dotnet: 'dotnet', net: 'dotnet', csharp: 'csharp', golang: 'go', k8s: 'kubernetes', tailwind: 'tailwindcss',
  nextjs: 'nextdotjs', nuxtjs: 'nuxtdotjs', machinelearning: '', ai: '', dsa: '', oop: '',
};

// Simple Icons slug rule: lowercase, '+'→plus, '.'→dot, '#'→sharp, '&'→and, drop everything else
export const skillSlug = (name) => {
  const raw = String(name || '').trim().toLowerCase();
  if (!raw) return '';
  const generic = raw
    .replace(/\+/g, 'plus')
    .replace(/\./g, 'dot')
    .replace(/#/g, 'sharp')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
  const loose = raw.replace(/[^a-z0-9]/g, '');
  if (Object.prototype.hasOwnProperty.call(SKILL_SLUGS, loose)) return SKILL_SLUGS[loose];
  return generic;
};

export const skillIconUrl = (name) => {
  const slug = skillSlug(name);
  return slug ? `https://cdn.simpleicons.org/${slug}` : '';
};