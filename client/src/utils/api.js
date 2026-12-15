function backendOrigin() {
  const configured = import.meta.env.VITE_BACKEND_URL?.trim() || import.meta.env.VITE_API_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured.includes('://') ? configured : `${window.location.protocol}//${configured}`);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin;
    } catch { /* A malformed build URL must not prevent the local demo from rendering. */ }
  }
  return window.location.origin;
}

const origin = typeof window === 'undefined' ? null : backendOrigin();

let accessToken = '';
try { accessToken = sessionStorage.getItem('resilitwin.access') || ''; } catch {}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(value) {
  accessToken = value.trim();
  try {
    if (accessToken) sessionStorage.setItem('resilitwin.access', accessToken);
    else sessionStorage.removeItem('resilitwin.access');
  } catch {}
}

export function apiUrl(path) {
  return new URL(path, origin).href;
}

export function socketUrl(machine) {
  const url = new URL(apiUrl('/ws'));
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('machine', machine);
  return url.href;
}

export function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  return fetch(apiUrl(path), { ...options, headers });
}

export function postJson(path, data, options = {}) {
  return apiFetch(path, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
