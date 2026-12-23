import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  CalendarDays,
  Sparkles,
  Users,
  Armchair,
  Search,
  Edit3,
  Trash2,
  Eye,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { eventService } from '../services/eventService';
import { EVENT_STATUSES } from '../utils/constants';
import {
  extractApiError,
  formatDateTime,
  getAvailableSeats,
  getOccupancyPercent,
} from '../utils/formatters';
import StatCard from '../components/ui/StatCard';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { CategoryBadge, StatusBadge } from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EventFormModal from '../components/events/EventFormModal';
import ParticipantsModal from '../components/events/ParticipantsModal';

export default function OrganizerDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [participantsEvent, setParticipantsEvent] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  const loadMyEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await eventService.getEvents({ mine: 'true', limit: 100, sort: '-createdAt' });
      setEvents(res?.data?.events || []);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load your events.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMyEvents();
  }, [loadMyEvents]);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (event) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleConfirmCancel = async (reason) => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      const res = await eventService.cancelEvent(cancelTarget._id, reason);
      const affected = res?.data?.affectedRegistrations ?? 0;
      toast.success(
        `Event cancelled.${affected > 0 ? ` ${affected} student registration(s) updated.` : ''}`
      );
      setCancelTarget(null);
      await loadMyEvents();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setCancelLoading(false);
    }
  };

  const now = Date.now();
  const totalEvents = events.length;
  const upcomingEvents = events.filter(
    (e) => e.status === 'upcoming' && new Date(e.date).getTime() > now
  ).length;
  const totalRegistrations = events.reduce((sum, e) => sum + (e.registeredCount || 0), 0);
  const totalAvailableSeats = events
    .filter((e) => e.status === 'upcoming' && new Date(e.date).getTime() > now)
    .reduce((sum, e) => sum + getAvailableSeats(e), 0);

  const filteredEvents = events.filter((ev) => {
    const matchSearch =
      !search.trim() ||
      ev.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      ev.venue.toLowerCase().includes(search.trim().toLowerCase());
    const matchStatus = !statusFilter || ev.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-12 h-60 w-60 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              Organizer Studio
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Manage your events, {user?.name?.split(' ')[0] || 'Organizer'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Create college events, track real-time registrations, and monitor seat availability.
            </p>
          </div>
          <Button
            icon={Plus}
            size="lg"
            className="bg-white text-indigo-700 hover:bg-indigo-50"
            onClick={handleOpenCreate}
          >
            Create Event
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="My Events"
          value={totalEvents}
          subtitle="Total events created"
          icon={CalendarDays}
          accent="indigo"
          loading={loading}
        />
        <StatCard
          title="Upcoming"
          value={upcomingEvents}
          subtitle="Scheduled ahead"
          icon={Sparkles}
          accent="emerald"
          loading={loading}
        />
        <StatCard
          title="Active Registrations"
          value={totalRegistrations}
          subtitle="Across your events"
          icon={Users}
          accent="violet"
          loading={loading}
        />
        <StatCard
          title="Available Seats"
          value={totalAvailableSeats}
          subtitle="On upcoming events"
          icon={Armchair}
          accent="amber"
          loading={loading}
        />
      </div>

      {/* Events Management Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Your Events</h3>
            <p className="text-xs text-slate-500">
              Edit details, inspect participants, or cancel an event.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="w-full sm:w-56">
              <Input
                icon={Search}
                placeholder="Search title or venue..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-40">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                {EVENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <Spinner label="Loading your events..." />
        ) : filteredEvents.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title={events.length === 0 ? 'No events created yet' : 'No matching events'}
              description={
                events.length === 0
                  ? 'Get started by publishing your first campus event.'
                  : 'Try adjusting your search or status filter.'
              }
              action={
                events.length === 0 ? (
                  <Button icon={Plus} onClick={handleOpenCreate}>
                    Create Your First Event
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Event
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-cell">
                    Schedule
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Capacity
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredEvents.map((ev) => {
                  const occupancy = getOccupancyPercent(ev);
                  const available = getAvailableSeats(ev);
                  return (
                    <tr key={ev._id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="min-w-0">
                          <Link
                            to={`/events/${ev._id}`}
                            className="block max-w-xs truncate font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {ev.title}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <CategoryBadge category={ev.category} />
                            <span className="truncate">{ev.venue}</span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-4 text-xs text-slate-600 md:table-cell">
                        <p className="font-medium text-slate-800">{formatDateTime(ev.date)}</p>
                        <p className="mt-0.5 text-slate-400">
                          Due: {formatDateTime(ev.registrationDeadline)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="w-32">
                          <div className="mb-1 flex justify-between text-xs font-medium">
                            <span className="text-slate-700">
                              {ev.registeredCount}/{ev.maxCapacity}
                            </span>
                            <span className="text-slate-400">
                              {ev.status === 'cancelled' ? '—' : `${available} left`}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                occupancy >= 100
                                  ? 'bg-rose-500'
                                  : occupancy >= 80
                                    ? 'bg-amber-500'
                                    : 'bg-indigo-600'
                              }`}
                              style={{ width: `${ev.status === 'cancelled' ? 0 : occupancy}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={Users}
                            onClick={() => setParticipantsEvent(ev)}
                            title="View registered students"
                          >
                            <span className="hidden xl:inline">Participants</span>
                          </Button>
                          <Link to={`/events/${ev._id}`} title="View details">
                            <Button variant="ghost" size="xs" icon={Eye} />
                          </Link>
                          {ev.status !== 'cancelled' ? (
                            <>
                              <Button
                                variant="ghost"
                                size="xs"
                                icon={Edit3}
                                onClick={() => handleOpenEdit(ev)}
                                title="Edit event"
                              />
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                icon={Trash2}
                                onClick={() => setCancelTarget(ev)}
                                title="Cancel event"
                              />
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <EventFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        event={editingEvent}
        onSaved={loadMyEvents}
      />

      <ParticipantsModal
        isOpen={Boolean(participantsEvent)}
        onClose={() => setParticipantsEvent(null)}
        event={participantsEvent}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelLoading}
        title="Cancel this event?"
        message={`"${cancelTarget?.title || 'This event'}" will be marked as cancelled and all active student registrations (${cancelTarget?.registeredCount || 0}) will be updated to cancelled.`}
        confirmLabel="Cancel Event"
        withReason
        reasonLabel="Cancellation reason (optional)"
        reasonPlaceholder="Explain why this event is being cancelled..."
      />
    </div>
  );
}
