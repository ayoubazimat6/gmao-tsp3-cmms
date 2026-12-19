import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from './AuthProvider';
import { notificationService } from '@/services/miscService';
import { SyncIndicator } from '@/components/SyncIndicator';

const NAV: { to: string; label: string; icon: string; perm?: string; staffOnly?: boolean }[] = [
  { to: '/', label: 'Tableau de bord', icon: '⌂', perm: 'planning.read' },
  { to: '/mes-taches', label: 'Mes tâches', icon: '✓', staffOnly: true },
  { to: '/planning', label: 'Planning & diffusion', icon: '▤', perm: 'planning.read' },
  { to: '/ot', label: 'Ordres de travail', icon: '⚙', perm: 'work_orders.read_all' },
  { to: '/di', label: 'Demandes (DI)', icon: '✎' },
  { to: '/equipements', label: 'Équipements', icon: '▦', perm: 'equipment.read' },
  { to: '/magasin', label: 'Magasin PDR', icon: '▣', perm: 'inventory.read' },
  { to: '/admin/personnel', label: 'Équipes & personnel', icon: '☺', perm: 'teams.read' },
  { to: '/admin/utilisateurs', label: 'Utilisateurs & rôles', icon: '⚿', perm: 'users.manage' },
  { to: '/admin/audit', label: 'Journal d’audit', icon: '☰', perm: 'audit.read' },
];

export function Layout() {
  const { can, staff, displayName, roles, signOut } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const unread = useQuery({ queryKey: ['notif-count'], queryFn: notificationService.unreadCount, refetchInterval: 60_000 });
  const items = NAV.filter(n => (n.staffOnly ? !!staff : !n.perm || can(n.perm)));
  const env = import.meta.env.VITE_APP_ENV as string | undefined;

  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">T3</span><div><strong>GMAO TSP3</strong><small>Électricité & Instrumentation</small></div></div>
        <nav aria-label="Navigation principale" onClick={() => setOpen(false)}>
          {items.map(n => <NavLink key={n.to} to={n.to} end={n.to === '/'} className="nav-item"><span className="nav-ico" aria-hidden>{n.icon}</span>{n.label}</NavLink>)}
        </nav>
        <div className="sidebar-foot">
          <div className="me"><strong>{displayName}</strong><small>{roles.join(', ') || 'aucun rôle'}</small></div>
          <button className="btn btn-ghost btn-sm" onClick={async () => { await signOut(); nav('/connexion'); }}>Se déconnecter</button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-toggle" aria-label="Menu" onClick={() => setOpen(o => !o)}>☰</button>
          {env && <span className="env-tag">{env}</span>}
          <div className="topbar-right">
            <SyncIndicator />
            <NavLink to="/notifications" className="bell" aria-label="Notifications">🔔{(unread.data ?? 0) > 0 && <span className="bell-count">{unread.data}</span>}</NavLink>
            {can('work_requests.create') && <NavLink to="/di?nouvelle=1" className="btn btn-warn btn-sm">+ DI</NavLink>}
            {can('work_orders.create') && <NavLink to="/ot/nouveau" className="btn btn-primary btn-sm">+ OT</NavLink>}
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
