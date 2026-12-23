import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Sparkles,
  TicketCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { eventService } from '../services/eventService';
import { registrationService } from '../services/registrationService';
import { extractApiError, formatDateShort, getRelativeTime } from '../utils/formatters';
import StatCard from '../components/ui/StatCard';
import EventCard from '../components/events/EventCard';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/Badge';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [registeringId, setRegisteringId] = useState(null);
  const [totalEvents, setTotalEvents] = useState(0);
  const [upcomingTotal, setUpcomingTotal] = useState(0);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [allRes, upcomingRes, myRegsRes] = await Promise.all([
        eventService.getEvents({ limit: 1 }),
        eventService.getEvents({ timeframe: 'upcoming', limit: 3, sort: 'date' }),
        registrationService.getMyRegistrations({ limit: 100 }),
      ]);
      setTotalEvents(allRes?.pagination?.total || 0);
      setUpcomingTotal(upcomingRes?.pagination?.total || 0);
      setUpcomingEvents(upcomingRes?.data?.events || []);
      setRegistrations(myRegsRes?.data?.registrations || []);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRegister = async (event) => {
    setRegisteringId(event._id);
    try {
      const res = await registrationService.registerForEvent(event._id);
      toast.success(res?.message || `Registered for ${event.title}!`);
      await loadDashboard();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setRegisteringId(null);
    }
  };

  const regStatusByEvent = registrations.reduce((acc, reg) => {
    const eventId = reg.event?._id || reg.event;
    if (eventId) acc[eventId] = reg.status;
    return acc;
  }, {});

  const activeRegistrationsCount = registrations.filter(
    (r) => r.status === 'registered' || r.status === 'attended'
  ).length;
  const cancelledCount = registrations.filter((r) => r.status === 'cancelled').length;
  const recentActivities = [...registrations]
    .sort((a, b) => {
      const tA = new Date(a.updatedAt || a.registeredAt).getTime();
      const tB = new Date(b.updatedAt || b.registeredAt).getTime();
      return tB - tA;
    })
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white shadow-md shadow-indigo-900/10 sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-16 h-60 w-60 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Student Portal
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {user?.name?.split(' ')[0] || 'Student'}
            </h2>
            <p className="mt-1.5 text-sm text-indigo-100">
              {user?.department ? `${user.department} · ` : ''}
              {user?.studentId ? `ID ${user.studentId} · ` : ''}
              Stay updated on campus events and manage your registrations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/events">
              <Button className="bg-white text-indigo-700 hover:bg-indigo-50" size="sm">
                Browse Events
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Link to="/registrations/my">
              <Button
                variant="outline"
                size="sm"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:border-white/40"
              >
                My Registrations
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Events"
          value={totalEvents}
          subtitle="Published across campus"
          icon={CalendarDays}
          accent="indigo"
          loading={loading}
        />
        <StatCard
          title="Upcoming Events"
          value={upcomingTotal}
          subtitle="Open or scheduled ahead"
          icon={Sparkles}
          accent="emerald"
          loading={loading}
        />
        <StatCard
          title="Registered Events"
          value={activeRegistrationsCount}
          subtitle="Active & attended passes"
          icon={TicketCheck}
          accent="violet"
          loading={loading}
        />
        <StatCard
          title="Cancelled"
          value={cancelledCount}
          subtitle="Previously withdrawn"
          icon={Clock}
          accent="amber"
          loading={loading}
        />
      </div>

      {/* Upcoming + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Upcoming Events</h3>
              <p className="text-xs text-slate-500">Reserve your seat before the deadline.</p>
            </div>
            <Link
              to="/events?timeframe=upcoming"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : upcomingEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming events right now"
              description="Once organizers publish upcoming events, they will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {upcomingEvents.slice(0, 2).map((event) => (
                <EventCard
                  key={event._id}
                  event={event}
                  registrationStatus={regStatusByEvent[event._id] || null}
                  canRegister
                  registering={registeringId === event._id}
                  onRegister={handleRegister}
                />
              ))}
            </div>
          )}
        </div>

        {/* Recent Activities */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Recent Activities</h3>
              <p className="text-xs text-slate-500">Your latest registration updates.</p>
            </div>
            <Link
              to="/registrations/my"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              History
            </Link>
          </div>

          <Card className="p-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : recentActivities.length === 0 ? (
              <div className="py-10 text-center">
                <TicketCheck className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">No activity yet</p>
                <p className="mt-1 text-xs text-slate-400">
                  Register for an event to see updates here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActivities.map((reg) => {
                  const cancelled = reg.status === 'cancelled';
                  const timestamp = cancelled ? reg.cancelledAt || reg.updatedAt : reg.registeredAt;
                  return (
                    <li key={reg._id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-1">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          cancelled
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {cancelled ? (
                          <XCircle className="h-4 w-4" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={reg.event?._id ? `/events/${reg.event._id}` : '/registrations/my'}
                          className="block truncate text-sm font-semibold text-slate-800 hover:text-indigo-600"
                        >
                          {reg.event?.title || 'Event'}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <StatusBadge status={reg.status} />
                          <span className="text-[11px] text-slate-400">
                            {getRelativeTime(timestamp)}
                            {reg.event?.date ? ` · ${formatDateShort(reg.event.date)}` : ''}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
