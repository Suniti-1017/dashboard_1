import api from '../api/client';

export const formatBytes = (n = 0) => {
  if (n < 1024) return `${n} B`;
  const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
  return `${n.toFixed(n >= 100 ? 0 : 1)} ${u[i]}`;
};
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString() : '—');
export const money = (n, cur = '') => (n == null ? '—' : `${cur ? cur + ' ' : ''}${Number(n).toLocaleString()}`);

// Files require the Authorization header, so we fetch them as blobs.
export async function downloadFile(path, filename, params) {
  const res = await api.get(path, { responseType: 'blob', params });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const KIND_LABEL = { images: 'Image', bim: 'BIM', arvr: 'AR/VR', documents: 'Document' };
export const KIND_PATH = { images: '/gallery', bim: '/bim', arvr: '/arvr', documents: '/documents' };
