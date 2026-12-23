import { useCallback, useEffect, useState } from 'react';
import { Search, Users, Mail, Building2, Hash } from 'lucide-react';
import { registrationService } from '../../services/registrationService';
import { extractApiError, formatDateTime, getInitials } from '../../utils/formatters';
import { REGISTRATION_STATUSES } from '../../utils/constants';
import Modal from '../ui/Modal';
import { Input, Select } from '../ui/Input';
import { StatusBadge } from '../ui/Badge';
import Spinner from '../ui/Spinner';
import EmptyState from '../ui/EmptyState';
import Pagination from '../ui/Pagination';

export default function ParticipantsModal({ isOpen, onClose, event }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setDebouncedSearch('');
      setStatus('');
      setPage(1);
      setData(null);
      setError('');
    }
  }, [isOpen]);

  const fetchParticipants = useCallback(async () => {
    if (!isOpen || !event?._id) return;
    setLoading(true);
    setError('');
    try {
      const response = await registrationService.getEventRegistrations(event._id, {
        search: debouncedSearch,
        status,
        page,
        limit: 10,
      });
      setData(response);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [isOpen, event?._id, debouncedSearch, status, page]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  const summary = data?.data?.summary;
  const registrations = data?.data?.registrations || [];
  const pagination = data?.pagination;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={event ? `Participants — ${event.title}` : 'Participants'}
      subtitle="Live registration list and attendance tracking from the server."
      size="xl"
    >
      {summary ? (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Total Records
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{summary.totalRegistrations}</p>
          </div>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
              Active
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-700">{summary.activeRegistrations}</p>
          </div>
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">
              Cancelled
            </p>
            <p className="mt-1 text-2xl font-bold text-rose-700">
              {summary.cancelledRegistrations}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">
              Seats Left
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{summary.availableSeats}</p>
          </div>
        </div>
      ) : null}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            icon={Search}
            placeholder="Search students by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter registration status"
        >
          <option value="">All Statuses</option>
          {REGISTRATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.charAt(0).toUpperCase() + st.slice(1)}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      ) : loading ? (
        <Spinner label="Loading participants..." />
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No participants found"
          description={
            debouncedSearch || status
              ? 'No registrations match your current search or status filter.'
              : 'No students have registered for this event yet.'
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Student
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 md:table-cell">
                    Department / ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 sm:table-cell">
                    Registered
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {registrations.map((reg) => (
                  <tr key={reg._id} className="transition hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700">
                          {getInitials(reg.student?.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {reg.student?.name || 'Unknown Student'}
                          </p>
                          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                            <Mail className="h-3 w-3 shrink-0" />
                            {reg.student?.email || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-slate-600 md:table-cell">
                      <div className="space-y-0.5">
                        <p className="flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-slate-400" />
                          {reg.student?.department || '—'}
                        </p>
                        <p className="flex items-center gap-1 text-slate-500">
                          <Hash className="h-3 w-3 text-slate-400" />
                          {reg.student?.studentId || '—'}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={reg.status} />
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-slate-500 sm:table-cell">
                      {formatDateTime(reg.registeredAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </Modal>
  );
}
