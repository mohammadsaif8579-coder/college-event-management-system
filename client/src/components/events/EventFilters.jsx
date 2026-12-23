import { Search, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { EVENT_CATEGORIES, EVENT_STATUSES, SORT_OPTIONS } from '../../utils/constants';
import { Input, Select } from '../ui/Input';
import Button from '../ui/Button';

export default function EventFilters({ filters, onChange, onReset, showStatus = true }) {
  const hasActiveFilters = Boolean(
    filters.search ||
      filters.category ||
      filters.status ||
      filters.date ||
      (filters.timeframe && filters.timeframe !== 'all') ||
      (filters.sort && filters.sort !== 'date')
  );

  const timeframes = [
    { value: 'all', label: 'All Events' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'past', label: 'Past' },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {timeframes.map((tf) => {
            const active = (filters.timeframe || 'all') === tf.value;
            return (
              <button
                key={tf.value}
                type="button"
                onClick={() => onChange('timeframe', tf.value)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-400 sm:flex">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </span>
          {hasActiveFilters ? (
            <Button variant="ghost" size="xs" icon={RotateCcw} onClick={onReset}>
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-2">
          <Input
            icon={Search}
            placeholder="Search events by title..."
            value={filters.search || ''}
            onChange={(e) => onChange('search', e.target.value)}
          />
        </div>

        <Select
          value={filters.category || ''}
          onChange={(e) => onChange('category', e.target.value)}
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </Select>

        {showStatus ? (
          <Select
            value={filters.status || ''}
            onChange={(e) => onChange('status', e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {EVENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.charAt(0).toUpperCase() + st.slice(1)}
              </option>
            ))}
          </Select>
        ) : null}

        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1 lg:grid-cols-1">
          <Select
            value={filters.sort || 'date'}
            onChange={(e) => onChange('sort', e.target.value)}
            aria-label="Sort events"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-52">
          <Input
            type="date"
            aria-label="Filter by date"
            value={filters.date || ''}
            onChange={(e) => onChange('date', e.target.value)}
          />
        </div>
        {filters.date ? (
          <button
            type="button"
            onClick={() => onChange('date', '')}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Clear date filter
          </button>
        ) : (
          <span className="text-xs text-slate-400">Filter by a specific event date (optional)</span>
        )}
      </div>
    </div>
  );
}
