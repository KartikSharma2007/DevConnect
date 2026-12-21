// Remembering where someone was heading, so sign-in can send them back there

export const loginPath = (location) => {
  const from = `${location.pathname}${location.search || ''}${location.hash || ''}`;
  return `/login?next=${encodeURIComponent(from)}`;
};

// Only allow paths inside this app, never another website
export const nextPath = (search, fallback = '/dashboard') => {
  const next = new URLSearchParams(search).get('next');
  const isLocal = next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\');
  return isLocal && !next.startsWith('/login') ? next : fallback;
};