import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  User as UserIcon,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { eventService } from '../services/eventService';
import { registrationService } from '../services/registrationService';
import { CATEGORY_STYLES } from '../utils/constants';
import {
  extractApiError,
  formatDateTime,
  getAvailableSeats,
  getOccupancyPercent,
  getRelativeTime,
  isEventRegistrationOpen,
} from '../utils/formatters';
import { CategoryBadge, StatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Spinner from '../components/ui/Spinner';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EventFormModal from '../components/events/EventFormModal';
import ParticipantsModal from '../components/events/ParticipantsModal';

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [event, setEvent] = useState(null);
  const [myRegistration, setMyRegistration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [cancelEventOpen, setCancelEventOpen] = useState(false);
  const [cancelRegOpen, setCancelRegOpen] = useState(false);

  const isStudent = user?.role === 'student';
  const canManage =
    user?.role === 'admin' ||
    (user?.role === 'organizer' &&
      event?.createdBy?._id &&
      event.createdBy._id === user._id);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await eventService.getEventById(id);
      setEvent(res?.data?.event || null);

      if (isAuthenticated && user?.role === 'student') {
        try {
          const regsRes = await registrationService.getMyRegistrations({ limit: 100 });
          const match = (regsRes?.data?.registrations || []).find(
            (r) => (r.event?._id || r.event) === id
          );
          setMyRegistration(match || null);
        } catch {
          setMyRegistration(null);
        }
      } else {
        setMyRegistration(null);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated, user?.role]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleRegister = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/events/${id}` } } });
      return;
    }
    setActionLoading(true);
    try {
      const res = await registrationService.registerForEvent(event._id);
      toast.success(res?.message || 'Successfully registered for this event!');
      await loadDetails();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRegistration = async () => {
    if (!myRegistration) return;
    setActionLoading(true);
    try {
      await registrationService.cancelRegistration(myRegistration._id);
      toast.success('Your registration has been cancelled.');
      setCancelRegOpen(false);
      await loadDetails();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelEvent = async (reason) => {
    setActionLoading(true);
    try {
      const res = await eventService.cancelEvent(event._id, reason);
      const affected = res?.data?.affectedRegistrations ?? 0;
      toast.success(
        `Event cancelled.${affected > 0 ? ` ${affected} registration(s) updated.` : ''}`
      );
      setCancelEventOpen(false);
      await loadDetails();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const wrapClass = isAuthenticated
    ? 'space-y-6'
    : 'mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8';

  if (loading) {
    return (
      <div className={wrapClass}>
        <Spinner label="Loading event details..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className={wrapClass}>
        <Card className="p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Event not available</h2>
          <p className="mt-1.5 text-sm text-slate-500">{error || 'This event could not be found.'}</p>
          <Link to="/events" className="mt-5 inline-block">
            <Button variant="outline" icon={ArrowLeft}>
              Back to Events
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const catStyle = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.other;
  const availableSeats = getAvailableSeats(event);
  const occupancy = getOccupancyPercent(event);
  const open = isEventRegistrationOpen(event);
  const isRegistered =
    myRegistration?.status === 'registered' || myRegistration?.status === 'attended';
  const eventPassed = new Date(event.date).getTime() <= Date.now();
  const deadlinePassed = new Date(event.registrationDeadline).getTime() < Date.now();
  const canCancelOwnReg =
    myRegistration?.status === 'registered' && event.status === 'upcoming' && !eventPassed;

  return (
    <div className={wrapClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>

        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Users}
              onClick={() => setParticipantsOpen(true)}
            >
              Participants
            </Button>
            {event.status !== 'cancelled' ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  icon={Edit3}
                  onClick={() => setEditOpen(true)}
                >
                  Edit
                </Button>
                <Button
                  variant="dangerOutline"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setCancelEventOpen(true)}
                >
                  Cancel Event
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Hero header */}
      <Card className="overflow-hidden">
        <div className={`bg-gradient-to-r ${catStyle.gradient} px-6 py-8 text-white sm:px-8`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
              {catStyle.label}
            </span>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold capitalize backdrop-blur">
              {event.status}
            </span>
            {isRegistered ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                You&apos;re {myRegistration.status}
              </span>
            ) : null}
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
            {event.title}
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
            <span className="inline-flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {formatDateTime(event.date)}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              {event.venue}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-3">
          {/* Left content */}
          <div className="space-y-6 lg:col-span-2">
            {event.status === 'cancelled' ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  <div>
                    <p className="text-sm font-bold text-rose-800">This event has been cancelled</p>
                    {event.cancellationReason ? (
                      <p className="mt-1 text-sm text-rose-700">
                        Reason: {event.cancellationReason}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <h2 className="text-base font-bold text-slate-900">About This Event</h2>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {event.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-xs">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-500">Registration Deadline</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatDateTime(event.registrationDeadline)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {deadlinePassed ? 'Closed' : `Closes ${getRelativeTime(event.registrationDeadline)}`}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-violet-600 shadow-xs">
                  <UserIcon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-500">Organized By</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.createdBy?.name || 'Campus Team'}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-slate-400">
                    <Building2 className="h-3 w-3" />
                    {event.createdBy?.department || event.createdBy?.email || 'Organizer'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right action sidebar */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Seat Availability
                </span>
                <CategoryBadge category={event.category} />
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-3xl font-extrabold text-slate-900">
                  {event.status === 'cancelled' ? 0 : availableSeats}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  of {event.maxCapacity} seats available
                </span>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    event.status === 'cancelled'
                      ? 'bg-slate-400'
                      : occupancy >= 100
                        ? 'bg-rose-500'
                        : occupancy >= 80
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                  }`}
                  style={{ width: `${event.status === 'cancelled' ? 0 : occupancy}%` }}
                />
              </div>
              <p className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {event.registeredCount} registered
                </span>
                <span>{occupancy}% filled</span>
              </p>

              <div className="mt-5 space-y-2.5 border-t border-slate-200/80 pt-4">
                {myRegistration ? (
                  <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-xs ring-1 ring-slate-200">
                    <span className="font-medium text-slate-500">Your Status</span>
                    <StatusBadge status={myRegistration.status} />
                  </div>
                ) : null}

                {!isAuthenticated ? (
                  open ? (
                    <Button className="w-full" size="lg" onClick={handleRegister}>
                      Sign in to Register
                    </Button>
                  ) : (
                    <p className="text-center text-xs font-medium text-slate-500">
                      Registration is currently closed for this event.
                    </p>
                  )
                ) : isStudent ? (
                  isRegistered ? (
                    canCancelOwnReg ? (
                      <Button
                        variant="dangerOutline"
                        className="w-full"
                        onClick={() => setCancelRegOpen(true)}
                      >
                        Cancel Registration
                      </Button>
                    ) : (
                      <p className="text-center text-xs font-medium text-slate-500">
                        {myRegistration.status === 'attended'
                          ? 'You attended this event.'
                          : 'Cancellation is no longer available.'}
                      </p>
                    )
                  ) : open ? (
                    <Button
                      className="w-full"
                      size="lg"
                      loading={actionLoading}
                      onClick={handleRegister}
                    >
                      {myRegistration?.status === 'cancelled'
                        ? 'Re-register for Event'
                        : 'Register Now'}
                    </Button>
                  ) : (
                    <div className="rounded-xl bg-slate-100 px-4 py-3 text-center text-xs font-semibold text-slate-600">
                      {event.status === 'cancelled'
                        ? 'Event Cancelled'
                        : eventPassed
                          ? 'Event Has Ended'
                          : deadlinePassed
                            ? 'Registration Deadline Passed'
                            : availableSeats === 0
                              ? 'Maximum Capacity Reached'
                              : 'Registration Unavailable'}
                    </div>
                  )
                ) : canManage ? (
                  <p className="text-center text-xs text-slate-500">
                    You have management access for this event.
                  </p>
                ) : (
                  <p className="text-center text-xs text-slate-500">
                    Registration is available for student accounts only.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Modals */}
      <EventFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        event={event}
        onSaved={loadDetails}
      />

      <ParticipantsModal
        isOpen={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        event={event}
      />

      <ConfirmDialog
        isOpen={cancelEventOpen}
        onClose={() => setCancelEventOpen(false)}
        onConfirm={handleCancelEvent}
        loading={actionLoading}
        title="Cancel this event?"
        message="This will mark the event as cancelled, reset active registrations to cancelled, and block future signups."
        confirmLabel="Cancel Event"
        withReason
        reasonLabel="Cancellation reason (optional)"
        reasonPlaceholder="e.g., Venue unavailable due to maintenance"
      />

      <ConfirmDialog
        isOpen={cancelRegOpen}
        onClose={() => setCancelRegOpen(false)}
        onConfirm={handleCancelRegistration}
        loading={actionLoading}
        title="Cancel your registration?"
        message={`Your seat for "${event.title}" will be released immediately. You can re-register later if seats remain before the deadline.`}
        confirmLabel="Yes, Cancel Seat"
      />
    </div>
  );
}
