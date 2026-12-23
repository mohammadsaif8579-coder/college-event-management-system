import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  CalendarDays,
  Sparkles,
  Users,
  ShieldCheck,
  Search,
  Edit3,
  Trash2,
  Eye,
  Info,
  Building2,
  Mail,
  BarChart3,
  UserCheck,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { eventService } from '../services/eventService';
import { registrationService } from '../services/registrationService';
import {
  CATEGORY_STYLES,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  REGISTRATION_STATUSES,
} from '../utils/constants';
import {
  extractApiError,
  formatDateTime,
  getAvailableSeats,
  getInitials,
  getOccupancyPercent,
} from '../utils/formatters';
import StatCard from '../components/ui/StatCard';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { CategoryBadge, RoleBadge, StatusBadge } from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Pagination from '../components/ui/Pagination';
import EventFormModal from '../components/events/EventFormModal';
import ParticipantsModal from '../components/events/ParticipantsModal';

const TABS = [
  { id: 'overview', label: 'Overview & Stats', icon: BarChart3 },
  { id: 'events', label: 'All Events', icon: CalendarDays },
  { id: 'organizers', label: 'Organizers', icon: UserCheck },
  { id: 'participants', label: 'Participants Explorer', icon: Users },
];

export default function AdminDashboardPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // All Events filters
  const [eventSearch, setEventSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [organizerEmailFilter, setOrganizerEmailFilter] = useState('');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [participantsEvent, setParticipantsEvent] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  // Participants Explorer tab
  const [selectedEventId, setSelectedEventId] = useState('');
  const [participantSearch, setParticipantSearch] = useState('');
  const [debouncedParticipantSearch, setDebouncedParticipantSearch] = useState('');
  const [participantStatus, setParticipantStatus] = useState('');
  const [participantPage, setParticipantPage] = useState(1);
  const [participantData, setParticipantData] = useState(null);
  const [participantLoading, setParticipantLoading] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await eventService.getEvents({ limit: 100, sort: '-createdAt' });
      const fetched = res?.data?.events || [];
      setEvents(fetched);
      setSelectedEventId((prev) => prev || fetched[0]?._id || '');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load system events.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedParticipantSearch(participantSearch.trim());
      setParticipantPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [participantSearch]);

  const loadParticipants = useCallback(async () => {
    if (activeTab !== 'participants' || !selectedEventId) return;
    setParticipantLoading(true);
    try {
      const res = await registrationService.getEventRegistrations(selectedEventId, {
        search: debouncedParticipantSearch,
        status: participantStatus,
        page: participantPage,
        limit: 12,
      });
      setParticipantData(res);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setParticipantLoading(false);
    }
  }, [activeTab, selectedEventId, debouncedParticipantSearch, participantStatus, participantPage, toast]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  // Real system stats derived from fetched events
  const stats = useMemo(() => {
    const now = Date.now();
    const upcoming = events.filter((e) => e.status === 'upcoming' && new Date(e.date).getTime() > now);
    const cancelled = events.filter((e) => e.status === 'cancelled');
    const totalRegistrations = events.reduce((sum, e) => sum + (e.registeredCount || 0), 0);
    const totalCapacity = events
      .filter((e) => e.status !== 'cancelled')
      .reduce((sum, e) => sum + (e.maxCapacity || 0), 0);
    const occupancy = totalCapacity > 0 ? Math.round((totalRegistrations / totalCapacity) * 100) : 0;

    const categoryCounts = EVENT_CATEGORIES.map((cat) => ({
      category: cat,
      count: events.filter((e) => e.category === cat).length,
    })).filter((c) => c.count > 0);

    return {
      totalEvents: events.length,
      upcomingCount: upcoming.length,
      cancelledCount: cancelled.length,
      totalRegistrations,
      totalCapacity,
      occupancy,
      categoryCounts,
    };
  }, [events]);

  // Unique organizers/creators derived strictly from real event metadata
  const organizers = useMemo(() => {
    const map = new Map();
    events.forEach((ev) => {
      const creator = ev.createdBy;
      if (!creator || !creator._id) return;
      if (!map.has(creator._id)) {
        map.set(creator._id, {
          ...creator,
          totalEvents: 0,
          upcomingEvents: 0,
          cancelledEvents: 0,
          totalRegistrations: 0,
        });
      }
      const entry = map.get(creator._id);
      entry.totalEvents += 1;
      if (ev.status === 'upcoming' && new Date(ev.date).getTime() > Date.now()) {
        entry.upcomingEvents += 1;
      }
      if (ev.status === 'cancelled') {
        entry.cancelledEvents += 1;
      }
      entry.totalRegistrations += ev.registeredCount || 0;
    });
    return Array.from(map.values()).sort((a, b) => b.totalEvents - a.totalEvents);
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchSearch =
        !eventSearch.trim() ||
        ev.title.toLowerCase().includes(eventSearch.trim().toLowerCase()) ||
        ev.venue.toLowerCase().includes(eventSearch.trim().toLowerCase()) ||
        (ev.createdBy?.name || '').toLowerCase().includes(eventSearch.trim().toLowerCase());
      const matchCategory = !categoryFilter || ev.category === categoryFilter;
      const matchStatus = !statusFilter || ev.status === statusFilter;
      const matchOrg =
        !organizerEmailFilter || ev.createdBy?.email === organizerEmailFilter;
      return matchSearch && matchCategory && matchStatus && matchOrg;
    });
  }, [events, eventSearch, categoryFilter, statusFilter, organizerEmailFilter]);

  const handleConfirmCancel = async (reason) => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      const res = await eventService.cancelEvent(cancelTarget._id, reason);
      const affected = res?.data?.affectedRegistrations ?? 0;
      toast.success(
        `Event cancelled.${affected > 0 ? ` ${affected} registration(s) updated.` : ''}`
      );
      setCancelTarget(null);
      await loadAllEvents();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 via-indigo-800 to-slate-900 p-6 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5" />
              Administrator Console
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              System Overview &amp; Governance
            </h2>
            <p className="mt-1.5 text-sm text-indigo-100">
              Monitor live campus statistics, manage all events, and inspect event participants.
            </p>
          </div>
          <Button
            icon={Plus}
            size="lg"
            className="bg-white text-indigo-700 hover:bg-indigo-50"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
          >
            Create Event
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-white p-1.5 shadow-xs ring-1 ring-slate-200/80">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Events"
              value={stats.totalEvents}
              subtitle={`${stats.cancelledCount} cancelled`}
              icon={CalendarDays}
              accent="indigo"
              loading={loading}
            />
            <StatCard
              title="Upcoming Events"
              value={stats.upcomingCount}
              subtitle="Scheduled across campus"
              icon={Sparkles}
              accent="emerald"
              loading={loading}
            />
            <StatCard
              title="Active Registrations"
              value={stats.totalRegistrations}
              subtitle={`${stats.occupancy}% seat occupancy`}
              icon={Users}
              accent="violet"
              loading={loading}
            />
            <StatCard
              title="Active Organizers"
              value={organizers.length}
              subtitle="Derived from event hosts"
              icon={UserCheck}
              accent="amber"
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Category Breakdown */}
            <Card className="p-6">
              <h3 className="text-base font-bold text-slate-900">Events by Category</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Live breakdown of all events published in the database.
              </p>

              {loading ? (
                <Spinner label="Calculating stats..." />
              ) : stats.categoryCounts.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  No events available yet to visualize.
                </p>
              ) : (
                <div className="mt-5 space-y-3.5">
                  {stats.categoryCounts
                    .sort((a, b) => b.count - a.count)
                    .map(({ category, count }) => {
                      const pct = Math.round((count / stats.totalEvents) * 100);
                      const style = CATEGORY_STYLES[category] || CATEGORY_STYLES.other;
                      return (
                        <div key={category}>
                          <div className="mb-1 flex items-center justify-between text-xs font-medium">
                            <span className="text-slate-700">{style.label}</span>
                            <span className="text-slate-500">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${style.gradient}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </Card>

            {/* Seat Utilization */}
            <Card className="p-6">
              <h3 className="text-base font-bold text-slate-900">Capacity &amp; Seat Utilization</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Aggregate seat usage across all non-cancelled events.
              </p>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900">{stats.occupancy}%</span>
                <span className="text-sm text-slate-500">overall occupancy</span>
              </div>

              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-500"
                  style={{ width: `${stats.occupancy}%` }}
                />
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-slate-900">{stats.totalCapacity}</p>
                  <p className="text-[11px] font-medium text-slate-500">Total Seats</p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3">
                  <p className="text-lg font-bold text-indigo-700">{stats.totalRegistrations}</p>
                  <p className="text-[11px] font-medium text-indigo-600">Filled</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-lg font-bold text-emerald-700">
                    {Math.max(0, stats.totalCapacity - stats.totalRegistrations)}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-600">Available</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {/* TAB 2: ALL EVENTS */}
      {activeTab === 'events' ? (
        <Card className="overflow-hidden">
          <div className="space-y-3 border-b border-slate-100 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">All Campus Events</h3>
                <p className="text-xs text-slate-500">
                  Admins can edit, inspect participants, and cancel any event.
                </p>
              </div>
              {organizerEmailFilter ? (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setOrganizerEmailFilter('')}
                >
                  Clear organizer filter ({organizerEmailFilter})
                </Button>
              ) : null}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                icon={Search}
                placeholder="Search title, venue, or organizer..."
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
              />
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </Select>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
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

          {loading ? (
            <Spinner label="Loading all events..." />
          ) : filteredEvents.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CalendarDays}
                title="No events match your filters"
                description="Create a new event or adjust your search criteria."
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
                    <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 lg:table-cell">
                      Host
                    </th>
                    <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-cell">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Seats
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
                  {filteredEvents.map((ev) => (
                    <tr key={ev._id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/events/${ev._id}`}
                          className="block max-w-xs truncate font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {ev.title}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <CategoryBadge category={ev.category} />
                          <span className="truncate">{ev.venue}</span>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3.5 text-xs lg:table-cell">
                        <p className="font-medium text-slate-800">{ev.createdBy?.name || '—'}</p>
                        <p className="text-slate-400">{ev.createdBy?.email || '—'}</p>
                      </td>
                      <td className="hidden px-4 py-3.5 text-xs text-slate-600 md:table-cell">
                        {formatDateTime(ev.date)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-slate-800">
                          {ev.registeredCount}/{ev.maxCapacity}
                        </p>
                        <p className="text-slate-400">
                          {ev.status === 'cancelled'
                            ? '0% filled'
                            : `${getOccupancyPercent(ev)}% · ${getAvailableSeats(ev)} left`}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={Users}
                            onClick={() => setParticipantsEvent(ev)}
                            title="View participants"
                          />
                          <Link to={`/events/${ev._id}`} title="View details">
                            <Button variant="ghost" size="xs" icon={Eye} />
                          </Link>
                          {ev.status !== 'cancelled' ? (
                            <>
                              <Button
                                variant="ghost"
                                size="xs"
                                icon={Edit3}
                                onClick={() => {
                                  setEditingEvent(ev);
                                  setFormOpen(true);
                                }}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {/* TAB 3: ORGANIZERS DIRECTORY (Derived from real events) */}
      {activeTab === 'organizers' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-sm text-indigo-900">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <p className="font-semibold">Live directory derived from published events</p>
              <p className="mt-0.5 text-xs leading-relaxed text-indigo-800/80">
                The current backend API does not expose dedicated <code>/api/users</code> endpoints
                for creating, deactivating, or changing user roles. This view displays real
                organizers and admins who have created events via <code>GET /api/events</code>.
                New organizer and admin accounts are currently provisioned with the backend{' '}
                <code>npm run seed</code> script.
              </p>
            </div>
          </div>

          {loading ? (
            <Spinner label="Loading organizers..." />
          ) : organizers.length === 0 ? (
            <EmptyState
              icon={UserCheck}
              title="No event organizers yet"
              description="Once organizers or admins create events, their profiles and event statistics will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {organizers.map((org) => (
                <Card key={org._id} className="p-5" hover>
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">
                      {getInitials(org.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="truncate font-bold text-slate-900">{org.name}</h4>
                        <RoleBadge role={org.role} />
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                        <Mail className="h-3 w-3 shrink-0" />
                        {org.email}
                      </p>
                      {org.department ? (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                          <Building2 className="h-3 w-3 shrink-0" />
                          {org.department}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-base font-bold text-slate-900">{org.totalEvents}</p>
                      <p className="text-[10px] font-medium uppercase text-slate-500">Events</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-emerald-700">{org.upcomingEvents}</p>
                      <p className="text-[10px] font-medium uppercase text-slate-500">Upcoming</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-indigo-700">
                        {org.totalRegistrations}
                      </p>
                      <p className="text-[10px] font-medium uppercase text-slate-500">Signups</p>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => {
                      setOrganizerEmailFilter(org.email);
                      setActiveTab('events');
                    }}
                  >
                    View {org.name.split(' ')[0]}&apos;s Events
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 4: PARTICIPANTS EXPLORER (Real GET /api/events/:id/registrations) */}
      {activeTab === 'participants' ? (
        <Card className="overflow-hidden">
          <div className="space-y-4 border-b border-slate-100 p-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Registered Students Explorer</h3>
              <p className="text-xs text-slate-500">
                Inspect and search real student registrations for any event across the system.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Select
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setParticipantPage(1);
                }}
                aria-label="Select event"
              >
                {events.length === 0 ? (
                  <option value="">No events available</option>
                ) : (
                  events.map((ev) => (
                    <option key={ev._id} value={ev._id}>
                      {ev.title} ({ev.registeredCount}/{ev.maxCapacity})
                    </option>
                  ))
                )}
              </Select>
              <Input
                icon={Search}
                placeholder="Search student name or email..."
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
              />
              <Select
                value={participantStatus}
                onChange={(e) => {
                  setParticipantStatus(e.target.value);
                  setParticipantPage(1);
                }}
              >
                <option value="">All Statuses</option>
                {REGISTRATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </option>
                ))}
              </Select>
            </div>

            {participantData?.data?.summary ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total</p>
                  <p className="mt-0.5 text-xl font-bold text-slate-900">
                    {participantData.data.summary.totalRegistrations}
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-indigo-600">Active</p>
                  <p className="mt-0.5 text-xl font-bold text-indigo-700">
                    {participantData.data.summary.activeRegistrations}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-rose-600">Cancelled</p>
                  <p className="mt-0.5 text-xl font-bold text-rose-700">
                    {participantData.data.summary.cancelledRegistrations}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-emerald-600">Seats Left</p>
                  <p className="mt-0.5 text-xl font-bold text-emerald-700">
                    {participantData.data.summary.availableSeats}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {!selectedEventId ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="No event selected"
                description="Create an event first to inspect registered students."
              />
            </div>
          ) : participantLoading ? (
            <Spinner label="Loading participants..." />
          ) : (participantData?.data?.registrations || []).length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="No student registrations found"
                description="No participants match the current filters for this event."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Student
                      </th>
                      <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-cell">
                        Department / ID
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </th>
                      <th className="hidden px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:table-cell">
                        Registered At
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {participantData.data.registrations.map((reg) => (
                      <tr key={reg._id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700">
                              {getInitials(reg.student?.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {reg.student?.name || 'Unknown'}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {reg.student?.email || '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3.5 text-xs text-slate-600 md:table-cell">
                          <p>{reg.student?.department || '—'}</p>
                          <p className="text-slate-400">{reg.student?.studentId || '—'}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={reg.status} />
                        </td>
                        <td className="hidden px-5 py-3.5 text-xs text-slate-500 sm:table-cell">
                          {formatDateTime(reg.registeredAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-4">
                <Pagination
                  pagination={participantData?.pagination}
                  onPageChange={setParticipantPage}
                />
              </div>
            </>
          )}
        </Card>
      ) : null}

      <EventFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        event={editingEvent}
        onSaved={loadAllEvents}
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
        message={`"${cancelTarget?.title || 'This event'}" will be cancelled and ${cancelTarget?.registeredCount || 0} active student registration(s) will be updated.`}
        confirmLabel="Cancel Event"
        withReason
        reasonLabel="Cancellation reason (optional)"
        reasonPlaceholder="e.g., Rescheduled due to exam conflicts"
      />
    </div>
  );
}
