import { Link, Outlet } from 'react-router-dom';
import { CalendarDays, ArrowRight, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDashboardPathForRole } from '../../utils/formatters';
import Button from '../ui/Button';

export default function PublicLayout() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/25">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900">
                CampusPulse
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:block">
                College Events
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/events"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Events
            </Link>
            {isAuthenticated ? (
              <Link to={getDashboardPathForRole(user?.role)}>
                <Button size="sm" icon={LayoutDashboard}>
                  Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">
                    Get Started
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-slate-600">
            <CalendarDays className="h-4 w-4 text-indigo-600" />
            CampusPulse — College Event Management System
          </div>
          <p>Secure role-based platform for students, organizers &amp; administrators.</p>
        </div>
      </footer>
    </div>
  );
}
