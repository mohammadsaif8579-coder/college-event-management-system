import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import { CATEGORY_STYLES } from '../../utils/constants';
import {
  formatTime,
  getAvailableSeats,
  getDateParts,
  getOccupancyPercent,
  isEventRegistrationOpen,
} from '../../utils/formatters';
import { CategoryBadge, StatusBadge } from '../ui/Badge';
import Button from '../ui/Button';

export default function EventCard({
  event,
  registrationStatus = null,
  onRegister,
  registering = false,
  canRegister = false,
}) {
  const catStyle = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.other;
  const dateParts = getDateParts(event.date);
  const availableSeats = getAvailableSeats(event);
  const occupancy = getOccupancyPercent(event);
  const open = isEventRegistrationOpen(event);
  const isFull = availableSeats === 0 && event.status === 'upcoming';
  const deadlinePassed =
    event.status === 'upcoming' && new Date(event.registrationDeadline).getTime() < Date.now();
  const isRegistered = registrationStatus === 'registered' || registrationStatus === 'attended';

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      {/* Colored accent bar */}
      <div className={`h-2 w-full bg-gradient-to-r ${catStyle.gradient}`} />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={event.category} />
            <StatusBadge status={event.status} />
          </div>
          <div className="flex shrink-0 flex-col items-center rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-center leading-none">
            <span className="text-[10px] font-bold tracking-wider text-indigo-600">
              {dateParts.month}
            </span>
            <span className="mt-0.5 text-lg font-extrabold text-slate-900">{dateParts.day}</span>
          </div>
        </div>

        <Link to={`/events/${event._id}`} className="mt-3.5 block">
          <h3 className="line-clamp-2 text-base font-bold text-slate-900 transition group-hover:text-indigo-600">
            {event.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">
          {event.description}
        </p>

        <div className="mt-4 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{formatTime(event.date)} · {new Date(event.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{event.venue}</span>
          </div>
        </div>

        {/* Seat availability progress */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-600">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {event.registeredCount}/{event.maxCapacity} filled
            </span>
            <span
              className={`font-semibold ${
                event.status === 'cancelled'
                  ? 'text-slate-400'
                  : availableSeats === 0
                    ? 'text-rose-600'
                    : availableSeats <= Math.max(5, Math.ceil(event.maxCapacity * 0.15))
                      ? 'text-amber-600'
                      : 'text-emerald-600'
              }`}
            >
              {event.status === 'cancelled'
                ? 'Cancelled'
                : availableSeats === 0
                  ? 'Full'
                  : `${availableSeats} seats left`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                event.status === 'cancelled'
                  ? 'bg-slate-300'
                  : occupancy >= 100
                    ? 'bg-rose-500'
                    : occupancy >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
              }`}
              style={{ width: `${event.status === 'cancelled' ? 0 : occupancy}%` }}
            />
          </div>
        </div>

        {/* Registration status & actions */}
        <div className="mt-5 flex items-center gap-2 pt-3 border-t border-slate-100">
          <Link to={`/events/${event._id}`} className="flex-1">
            <Button variant="outline" size="sm" className="w-full">
              Details
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>

          {isRegistered ? (
            <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {registrationStatus === 'attended' ? 'Attended' : 'Registered'}
            </span>
          ) : canRegister && onRegister && open ? (
            <Button
              size="sm"
              className="flex-1"
              loading={registering}
              onClick={() => onRegister(event)}
            >
              {registrationStatus === 'cancelled' ? 'Re-register' : 'Register'}
            </Button>
          ) : canRegister && isFull ? (
            <span className="inline-flex flex-1 items-center justify-center rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 ring-1 ring-inset ring-rose-200">
              Sold Out
            </span>
          ) : canRegister && deadlinePassed ? (
            <span className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
              <Clock className="h-3.5 w-3.5" />
              Closed
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
