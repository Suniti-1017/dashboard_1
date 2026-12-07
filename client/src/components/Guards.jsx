import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// UI convenience only. Every API call is authorised again on the server.
export function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center text-brown-500">Loading…</div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
export function RequireRole({ roles }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? <Outlet /> : <Navigate to="/" replace />;
}
