import { useEffect, useState } from 'react';
import { EVENT_CATEGORIES } from '../../utils/constants';
import {
  extractApiError,
  extractFieldErrors,
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from '../../utils/formatters';
import { eventService } from '../../services/eventService';
import { useToast } from '../../context/ToastContext';
import Modal from '../ui/Modal';
import { Input, Select, Textarea } from '../ui/Input';
import Button from '../ui/Button';

const getDefaultDates = () => {
  const now = new Date();
  const eventDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  eventDate.setHours(10, 0, 0, 0);
  const deadline = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
  deadline.setHours(23, 59, 0, 0);
  return {
    date: toDateTimeLocalValue(eventDate.toISOString()),
    registrationDeadline: toDateTimeLocalValue(deadline.toISOString()),
  };
};

const EMPTY_FORM = () => {
  const defaults = getDefaultDates();
  return {
    title: '',
    description: '',
    category: 'technical',
    venue: '',
    date: defaults.date,
    registrationDeadline: defaults.registrationDeadline,
    maxCapacity: '50',
    status: 'upcoming',
  };
};

export default function EventFormModal({ isOpen, onClose, event = null, onSaved }) {
  const isEditing = Boolean(event);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setFormError('');

    if (event) {
      setForm({
        title: event.title || '',
        description: event.description || '',
        category: event.category || 'technical',
        venue: event.venue || '',
        date: toDateTimeLocalValue(event.date),
        registrationDeadline: toDateTimeLocalValue(event.registrationDeadline),
        maxCapacity: String(event.maxCapacity ?? ''),
        status: event.status === 'completed' ? 'completed' : 'upcoming',
      });
    } else {
      setForm(EMPTY_FORM());
    }
  }, [isOpen, event]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) setFormError('');
  };

  const validate = () => {
    const nextErrors = {};
    const title = form.title.trim();
    const description = form.description.trim();
    const venue = form.venue.trim();
    const capacity = Number(form.maxCapacity);
    const now = new Date();

    if (title.length < 3 || title.length > 150) {
      nextErrors.title = 'Title must be between 3 and 150 characters.';
    }
    if (description.length < 10 || description.length > 3000) {
      nextErrors.description = 'Description must be between 10 and 3000 characters.';
    }
    if (!EVENT_CATEGORIES.includes(form.category)) {
      nextErrors.category = 'Please choose a valid category.';
    }
    if (venue.length < 2 || venue.length > 200) {
      nextErrors.venue = 'Venue must be between 2 and 200 characters.';
    }

    const eventDate = form.date ? new Date(form.date) : null;
    const deadlineDate = form.registrationDeadline ? new Date(form.registrationDeadline) : null;

    if (!eventDate || Number.isNaN(eventDate.getTime())) {
      nextErrors.date = 'Please provide a valid event date and time.';
    } else if (!isEditing && eventDate <= now) {
      nextErrors.date = 'Event date must be in the future.';
    } else if (isEditing && form.status === 'upcoming' && eventDate <= now) {
      nextErrors.date = 'Event date for an upcoming event must be in the future.';
    }

    if (!deadlineDate || Number.isNaN(deadlineDate.getTime())) {
      nextErrors.registrationDeadline = 'Please provide a valid registration deadline.';
    } else if (!isEditing && deadlineDate <= now) {
      nextErrors.registrationDeadline = 'Registration deadline must be in the future.';
    } else if (eventDate && !Number.isNaN(eventDate.getTime()) && deadlineDate > eventDate) {
      nextErrors.registrationDeadline = 'Registration deadline cannot be after the event date.';
    }

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
      nextErrors.maxCapacity = 'Capacity must be a whole number between 1 and 10,000.';
    } else if (isEditing && event.registeredCount > capacity) {
      nextErrors.maxCapacity = `Cannot be less than current active registrations (${event.registeredCount}).`;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      venue: form.venue.trim(),
      date: fromDateTimeLocalValue(form.date),
      registrationDeadline: fromDateTimeLocalValue(form.registrationDeadline),
      maxCapacity: Number.parseInt(form.maxCapacity, 10),
    };

    if (isEditing) {
      payload.status = form.status;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const response = isEditing
        ? await eventService.updateEvent(event._id, payload)
        : await eventService.createEvent(payload);

      toast.success(
        isEditing ? 'Event updated successfully.' : 'Event created successfully.'
      );
      if (onSaved) onSaved(response?.data?.event);
      onClose();
    } catch (err) {
      const fieldErrs = extractFieldErrors(err);
      if (Object.keys(fieldErrs).length > 0) {
        setErrors(fieldErrs);
      }
      setFormError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      title={isEditing ? 'Edit Event' : 'Create New Event'}
      subtitle={
        isEditing
          ? 'Update event details, schedule, or capacity.'
          : 'Publish a new college event for student registrations.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {formError}
          </div>
        ) : null}

        <Input
          label="Event Title"
          name="title"
          required
          maxLength={150}
          placeholder="e.g., Annual AI & Robotics Hackathon"
          value={form.title}
          onChange={(e) => handleChange('title', e.target.value)}
          error={errors.title}
        />

        <Textarea
          label="Description"
          name="description"
          required
          rows={4}
          maxLength={3000}
          placeholder="Describe the event agenda, rules, eligibility, and highlights..."
          value={form.description}
          onChange={(e) => handleChange('description', e.target.value)}
          error={errors.description}
          hint={`${form.description.length}/3000 characters (minimum 10)`}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Category"
            name="category"
            required
            value={form.category}
            onChange={(e) => handleChange('category', e.target.value)}
            error={errors.category}
          >
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </Select>

          <Input
            label="Venue"
            name="venue"
            required
            maxLength={200}
            placeholder="e.g., Main Auditorium, Block A"
            value={form.venue}
            onChange={(e) => handleChange('venue', e.target.value)}
            error={errors.venue}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Event Date & Time"
            name="date"
            type="datetime-local"
            required
            value={form.date}
            onChange={(e) => handleChange('date', e.target.value)}
            error={errors.date}
          />

          <Input
            label="Registration Deadline"
            name="registrationDeadline"
            type="datetime-local"
            required
            value={form.registrationDeadline}
            onChange={(e) => handleChange('registrationDeadline', e.target.value)}
            error={errors.registrationDeadline}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Maximum Capacity"
            name="maxCapacity"
            type="number"
            min={1}
            max={10000}
            step={1}
            required
            value={form.maxCapacity}
            onChange={(e) => handleChange('maxCapacity', e.target.value)}
            error={errors.maxCapacity}
            hint={
              isEditing
                ? `Currently ${event.registeredCount || 0} active registrations`
                : 'Whole number between 1 and 10,000'
            }
          />

          {isEditing ? (
            <Select
              label="Event Status"
              name="status"
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              error={errors.status}
              hint="To cancel an event, use the Cancel Event action."
            >
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
            </Select>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
