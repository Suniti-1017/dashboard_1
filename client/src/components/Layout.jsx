import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Landmark, PlusSquare, Images, Boxes, Glasses, Globe2, Users2, FileText, UserCog, ScrollText, Settings, LogOut, Menu, X, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/sites', label: 'Heritage Sites', icon: Landmark, end: true },
  { to: '/sites/new', label: 'Add New Heritage Site', icon: PlusSquare, roles: ['superadmin', 'architect'] },
  { to: '/gallery', label: 'Image Gallery', icon: Images },
  { to: '/bim', label: 'BIM / 5D BIM', icon: Boxes },
  { to: '/arvr', label: 'AR / VR Assets', icon: Glasses },
  { to: '/metaverse', label: 'Metaverse Models', icon: Globe2 },
  { to: '/architect-records', label: 'Architect Records', icon: ClipboardList, roles: ['superadmin', 'architect'] },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/users', label: 'User Management', icon: UserCog, roles: ['superadmin'] },
  { to: '/logs', label: 'Activity Logs', icon: ScrollText, roles: ['superadmin'] },
  { to: '/settings', label: 'Settings', icon: Settings },
];
const ROLE = { superadmin: 'Super Administrator', architect: 'Architect / Researcher', viewer: 'Viewer' };

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user.role));
  const out = async () => { await logout(); nav('/login'); };

  return (
    <div className="min-h-screen lg:flex">
      <header className="flex items-center justify-between bg-brown-800 px-4 py-3 text-beige-100 lg:hidden">
        <span className="font-serif text-lg">Heritage Atlas</span>
        <button onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </header>
      <aside className={`${open ? 'block' : 'hidden'} w-full shrink-0 bg-brown-800 text-beige-200 lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:overflow-y-auto`}>
        <div className="hidden border-b border-brown-600 px-5 py-5 lg:block">
          <div className="font-serif text-xl text-beige-50">Heritage Atlas</div>
          <div className="mt-0.5 text-xs text-gold-300">5D BIM & Metaverse documentation</div>
        </div>
        <nav className="space-y-0.5 p-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded px-3 py-2 text-sm transition-colors ${isActive ? 'bg-brown-600 text-white shadow-[inset_3px_0_0_#c4a24f]' : 'hover:bg-brown-700'}`}>
              <Icon size={17} /> {label}
            </NavLink>
          ))}
          <button onClick={out} className="flex w-full items-center gap-3 rounded px-3 py-2 text-sm hover:bg-brown-700"><LogOut size={17} /> Logout</button>
        </nav>
        <div className="border-t border-brown-600 p-4 text-xs">
          <div className="font-medium text-beige-50">{user.name}</div>
          <div className="text-brown-400">{ROLE[user.role]}</div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"><Outlet /></main>
    </div>
  );
}
