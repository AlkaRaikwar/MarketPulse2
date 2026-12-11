import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Bell, Building2, Contact, LayoutDashboard, LogOut, Megaphone, Menu, Target, CheckSquare, User, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { ROLE_LABELS } from '../utils/format';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: null, end: true },
  { to: '/companies', label: 'Companies', icon: Building2, roles: null },
  { to: '/contacts', label: 'Contacts', icon: Contact, roles: ['admin', 'sales_manager', 'sales_rep'] },
  { to: '/leads', label: 'Leads', icon: Target, roles: ['admin', 'sales_manager', 'sales_rep'] },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone, roles: ['admin', 'sales_manager', 'marketing_manager'] },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare, roles: ['admin', 'sales_manager', 'sales_rep'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: null },
  { to: '/users', label: 'User Management', icon: Users, roles: ['admin'] },
  { to: '/profile', label: 'Profile', icon: User, roles: null },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { unread } = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">Market<span>Pulse</span></div>
        <nav className="nav flex-column">
          {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-link" onClick={() => setOpen(false)}>
              <Icon size={18} /> <span>{label}</span>
              {to === '/notifications' && unread > 0 && <span className="count-pill">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <div className="fw-semibold text-truncate">{user.name}</div>
          <small>{ROLE_LABELS[user.role]}</small>
          <button className="btn btn-sm btn-outline-light mt-2 w-100" onClick={handleLogout}><LogOut size={14} className="me-1" />Log out</button>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button className="btn btn-light d-lg-none" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="ms-auto">
            <button className="btn btn-light position-relative" onClick={() => navigate('/notifications')} aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="count-pill floating">{unread}</span>}
            </button>
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
