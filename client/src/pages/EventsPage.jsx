import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { eventService } from '../services/eventService';
import { registrationService } from '../services/registrationService';
import { extractApiError } from '../utils/formatters';
import EventCard from '../components/events/EventCard';
import EventFilters from '../components/events/EventFilters';
import EventFormModal from '../components/events/EventFormModal';
import Pagination from '../components/ui/Pagination';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';

export default function EventsPage() {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    status: searchParams.get('status') || '',
    timeframe: searchParams.get('timeframe') || 'all',
    date: searchParams.get('date') || '',
    sort: searchParams.get('sort') || 'date',
  });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [regStatusMap, setRegStatusMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [registeringId, setRegisteringId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const isStudent = user?.role === 'student';
  const canCreate = user?.role === 'organizer' || user?.role === 'admin';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: 9,
        sort: filters.sort || 'date',
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.category) params.category = filters.category;
      if (filters.status) params.status = filters.status;
      if (filters.timeframe && filters.timeframe !== 'all') params.timeframe = filters.timeframe;
      if (filters.date) params.date = filters.date;

      const response = await eventService.getEvents(params);
      setEvents(response?.data?.events || []);
      setPagination(response?.pagination || null);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, filters.category, filters.status, filters.timeframe, filters.date, filters.sort, toast]);

  const loadMyRegStatuses = useCallback(async () => {
    if (!isAuthenticated || !isStudent) {
      setRegStatusMap({});
      return;
    }
    try {
      const res = await registrationService.getMyRegistrations({ limit: 100 });
      const map = {};
      (res?.data?.registrations || []).forEach((reg) => {
        const eventId = reg.event?._id || reg.event;
        if (eventId) map[eventId] = reg.status;
      });
      setRegStatusMap(map);
    } catch {
      // Non-blocking enrichment
    }
  }, [isAuthenticated, isStudent]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadMyRegStatuses();
  }, [loadMyRegStatuses]);

  // Keep URL search params in sync for shareable links
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch) next.set('search', debouncedSearch);
    if (filters.category) next.set('category', filters.category);
    if (filters.status) next.set('status', filters.status);
    if (filters.timeframe && filters.timeframe !== 'all') next.set('timeframe', filters.timeframe);
    if (filters.date) next.set('date', filters.date);
    if (filters.sort && filters.sort !== 'date') next.set('sort', filters.sort);
    if (page > 1) next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, filters.category, filters.status, filters.timeframe, filters.date, filters.sort, page, setSearchParams]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPage(1);
  };

  const handleReset = () => {
    setFilters({
      search: '',
      category: '',
      status: '',
      timeframe: 'all',
      date: '',
      sort: 'date',
    });
    setDebouncedSearch('');
    setPage(1);
  };

  const handleRegister = async (event) => {
    setRegisteringId(event._id);
    try {
      const res = await registrationService.registerForEvent(event._id);
      toast.success(res?.message || `Registered for ${event.title}!`);
      await Promise.all([loadEvents(), loadMyRegStatuses()]);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setRegisteringId(null);
    }
  };

  const containerClass = isAuthenticated
    ? 'space-y-6'
    : 'mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8';

  return (
    <div className={containerClass}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Campus Events</h2>
          <p className="mt-1 text-sm text-slate-500">
            Discover upcoming seminars, hackathons, workshops, and cultural programs.
          </p>
        </div>
        {canCreate ? (
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>
            Create Event
          </Button>
        ) : null}
      </div>

      <EventFilters filters={filters} onChange={handleFilterChange} onReset={handleReset} />

      {loading ? (
        <Spinner label="Loading events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events found"
          description="Try clearing or adjusting your search terms, category, or date filters."
          action={
            <Button variant="outline" onClick={handleReset}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event._id}
                event={event}
                registrationStatus={regStatusMap[event._id] || null}
                canRegister={isStudent}
                registering={registeringId === event._id}
                onRegister={handleRegister}
              />
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      {canCreate ? (
        <EventFormModal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          onSaved={loadEvents}
        />
      ) : null}
    </div>
  );
}
