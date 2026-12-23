export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateShort = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const formatTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const getDateParts = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { month: 'TBD', day: '--' };
  return {
    month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: date.getDate().toString().padStart(2, '0'),
  };
};

/**
 * Converts an ISO date string into the local YYYY-MM-DDTHH:mm value
 * expected by HTML <input type="datetime-local" />.
 */
export const toDateTimeLocalValue = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

/**
 * Converts a local <input type="datetime-local" /> value to a full ISO 8601 UTC string.
 */
export const fromDateTimeLocalValue = (localValue) => {
  if (!localValue) return '';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
};

export const getAvailableSeats = (event) => {
  if (!event) return 0;
  if (typeof event.availableSeats === 'number') return Math.max(0, event.availableSeats);
  return Math.max(0, (event.maxCapacity || 0) - (event.registeredCount || 0));
};

export const getOccupancyPercent = (event) => {
  if (!event || !event.maxCapacity) return 0;
  return Math.min(100, Math.round(((event.registeredCount || 0) / event.maxCapacity) * 100));
};

export const isEventRegistrationOpen = (event) => {
  if (!event || event.status !== 'upcoming') return false;
  const now = Date.now();
  return (
    new Date(event.date).getTime() > now &&
    new Date(event.registrationDeadline).getTime() >= now &&
    getAvailableSeats(event) > 0
  );
};

export const getRelativeTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = date.getTime() - Date.now();
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  if (absMins < 1) return 'just now';
  if (absMins < 60) return diffMs < 0 ? `${absMins}m ago` : `in ${absMins}m`;
  const absHours = Math.round(absMins / 60);
  if (absHours < 24) return diffMs < 0 ? `${absHours}h ago` : `in ${absHours}h`;
  const absDays = Math.round(absHours / 24);
  if (absDays < 30) return diffMs < 0 ? `${absDays}d ago` : `in ${absDays}d`;
  return formatDateShort(value);
};

export const extractApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error) return fallback;
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Please check your connection or server CORS settings.';
  }
  if (error.code === 'ECONNABORTED') {
    return 'The request timed out. If the server is waking up, please try again in a moment.';
  }
  return error.message || fallback;
};

export const extractFieldErrors = (error) => {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, item) => {
    if (item?.field && item?.message && !acc[item.field]) {
      acc[item.field] = item.message;
    }
    return acc;
  }, {});
};

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const getDashboardPathForRole = (role) => {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'organizer') return '/organizer/dashboard';
  return '/student/dashboard';
};
