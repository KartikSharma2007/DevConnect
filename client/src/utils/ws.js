/**
 * Build a WebSocket URL for the Django Channels backend.
 *
 *  - VITE_WS_URL (e.g. wss://api.example.com) wins if set.
 *  - In `vite dev` we talk straight to Django on port 8000 (Vite's proxy is for HTTP only).
 *  - In a production build we assume the WebSocket is served from the same host.
 *
 * The DRF token goes in the query string because browsers can't set headers on a WebSocket.
 */
export const buildWsUrl = (path, token) => {
  const secure = window.location.protocol === 'https:';
  const proto = secure ? 'wss:' : 'ws:';
  const base =
    import.meta.env.VITE_WS_URL ||
    (import.meta.env.DEV
      ? `${proto}//${window.location.hostname}:8000`
      : `${proto}//${window.location.host}`);
  return `${base.replace(/\/$/, '')}${path}?token=${encodeURIComponent(token)}`;
};