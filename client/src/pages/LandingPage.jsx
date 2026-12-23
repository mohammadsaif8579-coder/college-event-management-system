import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ShieldCheck,
  Users,
  Zap,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { eventService } from '../services/eventService';
import { useAuth } from '../context/AuthContext';
import { getDashboardPathForRole } from '../utils/formatters';
import { CATEGORY_STYLES, EVENT_CATEGORIES } from '../utils/constants';
import Button from '../components/ui/Button';
import EventCard from '../components/events/EventCard';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({ total: 0, upcoming: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [allRes, upcomingRes] = await Promise.all([
          eventService.getEvents({ limit: 1 }),
          eventService.getEvents({ timeframe: 'upcoming', limit: 6, sort: 'date' }),
        ]);
        if (!active) return;
        setEvents(upcomingRes?.data?.events || []);
        setStats({
          total: allRes?.pagination?.total || 0,
          upcoming: upcomingRes?.pagination?.total || 0,
        });
      } catch {
        if (active) setEvents([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const features = [
    {
      icon: Zap,
      title: 'Instant Seat Reservation',
      desc: 'Atomic database seat locking prevents overbooking and duplicate registrations even during peak campus launches.',
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      icon: ShieldCheck,
      title: 'Role-Based Security',
      desc: 'Dedicated dashboards and protected API permissions tailored for Students, Organizers, and Administrators.',
      color: 'bg-violet-50 text-violet-600',
    },
    {
      icon: Users,
      title: 'Live Organizer Studio',
      desc: 'Track real-time participant lists, registration statuses, available seats, and search students by name or email.',
      color: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-100/70 via-white to-violet-50/60" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              Unified Campus Event Platform
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Discover, host &amp; manage{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                college events
              </span>{' '}
              effortlessly.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              One modern hub for hackathons, workshops, seminars, cultural fests, and club
              activities — with real-time seat tracking and secure JWT-authenticated registration.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/events">
                <Button size="lg">
                  Explore Events
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              {isAuthenticated ? (
                <Link to={getDashboardPathForRole(user?.role)}>
                  <Button variant="outline" size="lg">
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <Link to="/register">
                  <Button variant="outline" size="lg">
                    Create Student Account
                  </Button>
                </Link>
              )}
            </div>

            <div className="mt-12 grid grid-cols-3 gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-xs backdrop-blur sm:gap-8">
              <div>
                <p className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {loading ? '—' : stats.total}
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">Total Events</p>
              </div>
              <div className="border-x border-slate-200">
                <p className="text-2xl font-extrabold text-indigo-600 sm:text-3xl">
                  {loading ? '—' : stats.upcoming}
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">Upcoming Now</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-emerald-600 sm:text-3xl">3</p>
                <p className="mt-0.5 text-xs font-medium text-slate-500">Role Portals</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories strip */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {EVENT_CATEGORIES.map((cat) => {
            const style = CATEGORY_STYLES[cat];
            return (
              <Link
                key={cat}
                to={`/events?category=${cat}`}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ring-1 ring-inset transition hover:shadow-xs ${style.badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                {style.label}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Upcoming events */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Upcoming Events</h2>
            <p className="mt-1 text-sm text-slate-500">
              Live events currently open or upcoming on campus.
            </p>
          </div>
          <Link
            to="/events?timeframe=upcoming"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
          >
            View all events
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <Spinner label="Fetching live campus events..." />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming events posted yet"
            description="Organizers and admins can create new events from their dashboard. Check back soon for fresh campus activities!"
            action={
              <Link to={isAuthenticated ? getDashboardPathForRole(user?.role) : '/login'}>
                <Button variant="outline">
                  {isAuthenticated ? 'Open Dashboard' : 'Sign In as Organizer / Admin'}
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {features.map(({ icon: Icon, title, desc, color }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
            >
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 px-6 py-12 text-center text-white shadow-xl shadow-indigo-900/15 sm:px-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to join the next campus experience?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-indigo-100 sm:text-base">
            Register in seconds as a student to browse schedules, secure your seat, and manage all
            your event passes in one place.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-indigo-100">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Zero duplicate bookings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Instant seat status
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Easy cancellations
            </span>
          </div>
          <div className="mt-8 flex justify-center gap-3">
            <Link to={isAuthenticated ? '/events' : '/register'}>
              <Button className="bg-white text-indigo-700 shadow-sm hover:bg-indigo-50" size="lg">
                {isAuthenticated ? 'Browse Events' : 'Register Free'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
