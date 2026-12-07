import axios from 'axios';

// The access token lives only in memory (not localStorage) so injected scripts cannot steal it.
// The long-lived refresh token is an httpOnly cookie the browser sends automatically.
let token = null;
let onAuthFail = () => {};
export const setOnAuthFail = (fn) => { onAuthFail = fn; };
export const setToken = (t) => { token = t; };

const api = axios.create({ baseURL: '/api', withCredentials: true });

api.interceptors.request.use((cfg) => {
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

let refreshing = null;
export function refreshSession() {
  if (!refreshing) {
    refreshing = axios.post('/api/auth/refresh', {}, { withCredentials: true })
      .then((r) => { token = r.data.accessToken; return r.data; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

api.interceptors.response.use((r) => r, async (err) => {
  const orig = err.config;
  if (err.response?.status === 401 && orig && !orig._retry && !orig.url.startsWith('/auth/')) {
    orig._retry = true;
    try {
      await refreshSession();
      orig.headers.Authorization = `Bearer ${token}`;
      return api(orig);
    } catch { token = null; onAuthFail(); }
  }
  return Promise.reject(err);
});

export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
export default api;
