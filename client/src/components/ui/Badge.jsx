import { CATEGORY_STYLES, STATUS_STYLES } from '../../utils/constants';

export function CategoryBadge({ category, className = '' }) {
  const style = CATEGORY_STYLES[category] || CATEGORY_STYLES.other;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style.badge} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function StatusBadge({ status, className = '' }) {
  const style = STATUS_STYLES[status] || {
    label: status || 'Unknown',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style.badge} ${className}`}
    >
      {style.label}
    </span>
  );
}

export function RoleBadge({ role, className = '' }) {
  const styles = {
    admin: 'bg-violet-50 text-violet-700 ring-violet-200',
    organizer: 'bg-amber-50 text-amber-800 ring-amber-200',
    student: 'bg-sky-50 text-sky-700 ring-sky-200',
  };
  const label = role ? role.charAt(0).toUpperCase() + role.slice(1) : 'User';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[role] || 'bg-slate-100 text-slate-700 ring-slate-200'} ${className}`}
    >
      {label}
    </span>
  );
}
