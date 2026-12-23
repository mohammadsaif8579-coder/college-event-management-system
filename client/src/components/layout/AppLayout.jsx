import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  LayoutDashboard,
  Compass,
  TicketCheck,
  ClipboardList,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ChevronDown,
  User as UserIcon,
  Mail,
  Building2,
  Hash,
  Home,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { checkApiHealth } from '../../services/api';
import { ROLE_LABELS } from '../../utils/constants';
import { getInitials } from '../../utils/formatters';
import { RoleBadge } from '../ui/Badge';
import Modal from '../ui/Modal';

const getNavItems = (role) => {
  if (role === 'admin') {
    return [
      { to: '/admin/dashboard', label: 'Admin Dashboard', icon: ShieldCheck },
      { to: '/events', label: 'Browse Events', icon: Compass },
    ];
  }
  if (role === 'organizer') {
    return [
      { to: '/organizer/dashboard', label: 'Organizer Studio', icon: ClipboardList },
      { to: '/events', label: 'Browse Events', icon: Compass },
    ];
  }
  return [
    { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/events', label: 'Browse Events', icon: Compass },
    { to: '/registrations/my', label: 'My Registrations', icon: TicketCheck },
  ];
};

const getPageTitle = (pathname) => {
  if (pathname.startsWith('/admin/dashboard')) return 'Admin Dashboard';
  if (pathname.startsWith('/organizer/dashboard')) return 'Organizer Dashboard';
  if (pathname.startsWith('/student/dashboard')) return 'Student Dashboard';
  if (pathname.startsWith('/registrations/my')) return 'My Registrations';
  if (pathname.match(/^\/events\/[^/]+$/)) return 'Event Details';
  if (pathname.startsWith('/events')) return 'Campus Events';
  return 'CampusPulse';
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const dropdownRef = useRef(null);

  const navItems = getNavItems(user?.role);

  useEffect(() => {
    setSidebarOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    checkApiHealth()
      .then((res) => {
        if (active) setApiStatus(res?.database === 'connected' ? 'online' : 'degraded');
      })
      .catch(() => {
        if (active) setApiStatus('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const statusIndicator = {
    checking: { color: 'bg-slate-400', label: 'Checking API...' },
    online: { color: 'bg-emerald-500', label: 'API Connected' },
    degraded: { color: 'bg-amber-500', label: 'DB Reconnecting' },
    offline: { color: 'bg-rose-500', label: 'API Unreachable' },
  }[apiStatus];

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/25">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              CampusPulse
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {ROLE_LABELS[user?.role] || 'Portal'}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Navigation
        </p>
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 shadow-xs shadow-indigo-100'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition ${
                    isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                />
                {label}
              </>
            )}
          </NavLink>
        ))}

        <div className="pt-4">
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Quick Links
          </p>
          <Link
            to="/"
            className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-900"
          >
            <Home className="h-4.5 w-4.5 text-slate-400 group-hover:text-slate-600" />
            Home Page
          </Link>
        </div>
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
          <span className={`h-2 w-2 rounded-full ${statusIndicator.color}`} />
          <span className="truncate">{statusIndicator.label}</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[82vw] bg-white shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
              {getPageTitle(location.pathname)}
            </h1>
          </div>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white py-1.5 pr-3 pl-1.5 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">
                {getInitials(user?.name)}
              </span>
              <div className="hidden text-left sm:block">
                <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900">
                  {user?.name}
                </p>
                <p className="text-[11px] capitalize text-slate-500">{user?.role}</p>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition ${profileMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {profileMenuOpen ? (
              <div className="animate-scale-in absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3.5">
                  <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  <div className="mt-2">
                    <RoleBadge role={user?.role} />
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setProfileModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100"
                  >
                    <UserIcon className="h-4 w-4 text-slate-400" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <div className="animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Profile Modal (backed by real /api/auth/me user state) */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Account Profile"
        subtitle="Your authenticated CampusPulse account details."
        size="sm"
      >
        <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-bold text-white shadow-sm">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900">{user?.name}</h3>
            <div className="mt-1">
              <RoleBadge role={user?.role} />
            </div>
          </div>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
            <Mail className="h-4 w-4 text-slate-400" />
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Email
              </dt>
              <dd className="font-medium text-slate-800">{user?.email}</dd>
            </div>
          </div>

          {user?.department ? (
            <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
              <Building2 className="h-4 w-4 text-slate-400" />
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Department
                </dt>
                <dd className="font-medium text-slate-800">{user.department}</dd>
              </div>
            </div>
          ) : null}

          {user?.studentId ? (
            <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
              <Hash className="h-4 w-4 text-slate-400" />
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Student ID
                </dt>
                <dd className="font-medium text-slate-800">{user.studentId}</dd>
              </div>
            </div>
          ) : null}
        </dl>
      </Modal>
    </div>
  );
}
