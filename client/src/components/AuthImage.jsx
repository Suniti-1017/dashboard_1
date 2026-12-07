import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import api from '../api/client';

// <img> cannot send the Authorization header, so we fetch as a blob and show an object URL.
export default function AuthImage({ path, alt = '', className = '' }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url, dead = false;
    setSrc(null); setFailed(false);
    api.get(path, { responseType: 'blob' })
      .then((r) => { if (!dead) { url = URL.createObjectURL(r.data); setSrc(url); } })
      .catch(() => !dead && setFailed(true));
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  if (failed) return <div className={`grid place-items-center bg-beige-100 text-brown-400 ${className}`}><ImageOff size={22} /></div>;
  if (!src) return <div className={`animate-pulse bg-beige-100 ${className}`} />;
  return <img src={src} alt={alt} className={className} />;
}
