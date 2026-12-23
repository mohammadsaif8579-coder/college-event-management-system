import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, TicketCheck, ArrowUpRight, RotateCcw, XCircle } from 'lucide-react';
import { registrationService } from '../services/registrationService';
import { useToast } from '../context/ToastContext';
import {
  extractApiError,
  formatDateTime,
  isEventRegistrationOpen,
} from '../utils/formatters';
import { CategoryBadge, StatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Spinner from '../components/ui/Spinner';
import EmptyState from '../components/ui/EmptyState';
import Pagination from '../components/ui/Pagination';
import ConfirmDialog from '../components/ui/ConfirmDialog';

const TABS = [
  { value: '', label: 'All' },
  { value: 'registered', label: 'Registered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'attended', label: 'Attended' },
];

export default function MyRegistrationsPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [registrations, setRegistrations] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [reactivatingId, setReactivatingId] = useState(null);

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await registrationService.getMyRegistrations({
        status,
        page,
        limit: 9,
      });
      setRegistrations(res?.data?.registrations || []);
      setPagination(res?.pagination || null);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load your registrations.'));
    } finally {
      setLoading(false);
    }
  }, [status, page, toast]);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setActionLoading(true);
    try {
      await registrationService.cancelRegistration(cancelTarget._id);
      toast.success('Registration cancelled and seat released.');
      setCancelTarget(null);
      await loadRegistrations();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (eventId) => {
    setReactivatingId(eventId);
    try {
      const res = await registrationService.registerForEvent(eventId);
      toast.success(res?.message || 'Registration re-activated!');
      await loadRegistrations();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setReactivatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">My Registrations</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track your registered events, pass statuses, and cancel upcoming bookings when needed.
          </p>
        </div>
        <Link to="/events">
          <Button variant="outline" size="sm">
            Browse More Events
          </Button>
        </Link>
      </div>

      {/* Status filter tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-slate-200/80">
        {TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.value || 'all'}
              type="button"
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Spinner label="Loading your registrations..." />
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={TicketCheck}
          title={status ? `No ${status} registrations` : 'You have not registered for any events yet'}
          description="Explore upcoming campus events and reserve your spot in one click."
          action={
            <Link to="/events?timeframe=upcoming">
              <Button>Explore Upcoming Events</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {registrations.map((reg) => {
              const event = reg.event;
              const eventDatePassed = event ? new Date(event.date).getTime() <= Date.now() : true;
              const canCancel =
                reg.status === 'registered' &&
                event &&
                event.status === 'upcoming' &&
                !eventDatePassed;
              const canReactivate =
                reg.status === 'cancelled' && event && isEventRegistrationOpen(event);

              return (
                <Card key={reg._id} className="flex flex-col p-5" hover>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {event?.category ? <CategoryBadge category={event.category} /> : null}
                      <StatusBadge status={reg.status} />
                    </div>
                    {event?.status === 'cancelled' ? (
                      <span className="text-[11px] font-semibold text-rose-600">Event Cancelled</span>
                    ) : null}
                  </div>

                  <Link
                    to={event?._id ? `/events/${event._id}` : '/events'}
                    className="mt-3 block"
                  >
                    <h3 className="line-clamp-2 text-base font-bold text-slate-900 transition hover:text-indigo-600">
                      {event?.title || 'Event Removed'}
                    </h3>
                  </Link>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {formatDateTime(event?.date)}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{event?.venue || '—'}</span>
                    </p>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                    <div className="flex justify-between">
                      <span>Registered on</span>
                      <span className="font-medium text-slate-700">
                        {formatDateTime(reg.registeredAt)}
                      </span>
                    </div>
                    {reg.cancelledAt ? (
                      <div className="mt-1 flex justify-between">
                        <span>Cancelled on</span>
                        <span className="font-medium text-rose-600">
                          {formatDateTime(reg.cancelledAt)}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-4">
                    {event?._id ? (
                      <Link to={`/events/${event._id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                          View Event
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    ) : null}

                    {canCancel ? (
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        icon={XCircle}
                        onClick={() => setCancelTarget(reg)}
                      >
                        Cancel
                      </Button>
                    ) : canReactivate ? (
                      <Button
                        size="sm"
                        icon={RotateCcw}
                        loading={reactivatingId === event._id}
                        onClick={() => handleReactivate(event._id)}
                      >
                        Re-register
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={actionLoading}
        title="Cancel registration?"
        message={`Release your seat for "${cancelTarget?.event?.title || 'this event'}"? You can re-register before the deadline if seats remain.`}
        confirmLabel="Cancel Seat"
      />
    </div>
  );
}
