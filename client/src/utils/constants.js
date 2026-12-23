export const EVENT_CATEGORIES = [
  'technical',
  'cultural',
  'sports',
  'workshop',
  'seminar',
  'hackathon',
  'club',
  'other',
];

export const EVENT_STATUSES = ['upcoming', 'cancelled', 'completed'];

export const REGISTRATION_STATUSES = ['registered', 'cancelled', 'attended'];

export const SORT_OPTIONS = [
  { value: 'date', label: 'Soonest First' },
  { value: '-date', label: 'Latest Date First' },
  { value: '-createdAt', label: 'Recently Added' },
  { value: 'title', label: 'Title (A–Z)' },
  { value: '-title', label: 'Title (Z–A)' },
];

export const CATEGORY_STYLES = {
  technical: {
    label: 'Technical',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    gradient: 'from-indigo-600 to-blue-600',
    dot: 'bg-indigo-500',
  },
  cultural: {
    label: 'Cultural',
    badge: 'bg-pink-50 text-pink-700 ring-pink-200',
    gradient: 'from-pink-600 to-rose-500',
    dot: 'bg-pink-500',
  },
  sports: {
    label: 'Sports',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    gradient: 'from-emerald-600 to-teal-500',
    dot: 'bg-emerald-500',
  },
  workshop: {
    label: 'Workshop',
    badge: 'bg-amber-50 text-amber-800 ring-amber-200',
    gradient: 'from-amber-500 to-orange-500',
    dot: 'bg-amber-500',
  },
  seminar: {
    label: 'Seminar',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
    gradient: 'from-sky-600 to-cyan-500',
    dot: 'bg-sky-500',
  },
  hackathon: {
    label: 'Hackathon',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200',
    gradient: 'from-violet-600 to-purple-600',
    dot: 'bg-violet-500',
  },
  club: {
    label: 'Club',
    badge: 'bg-teal-50 text-teal-700 ring-teal-200',
    gradient: 'from-teal-600 to-emerald-500',
    dot: 'bg-teal-500',
  },
  other: {
    label: 'Other',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    gradient: 'from-slate-600 to-slate-500',
    dot: 'bg-slate-500',
  },
};

export const STATUS_STYLES = {
  upcoming: {
    label: 'Upcoming',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
  registered: {
    label: 'Registered',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  },
  attended: {
    label: 'Attended',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
};

export const ROLE_LABELS = {
  student: 'Student',
  organizer: 'Organizer',
  admin: 'Administrator',
};

export const TOKEN_STORAGE_KEY = 'campuspulse_jwt_token';
