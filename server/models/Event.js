const mongoose = require('mongoose');

const EVENT_CATEGORIES = Object.freeze([
  'technical',
  'cultural',
  'sports',
  'workshop',
  'seminar',
  'hackathon',
  'club',
  'other',
]);

const EVENT_STATUSES = Object.freeze(['upcoming', 'cancelled', 'completed']);

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      minlength: [3, 'Event title must be at least 3 characters long'],
      maxlength: [150, 'Event title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      minlength: [10, 'Event description must be at least 10 characters long'],
      maxlength: [3000, 'Event description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Event category is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: EVENT_CATEGORIES,
        message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`,
      },
    },
    venue: {
      type: String,
      required: [true, 'Event venue is required'],
      trim: true,
      minlength: [2, 'Event venue must be at least 2 characters long'],
      maxlength: [200, 'Event venue cannot exceed 200 characters'],
    },
    date: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    registrationDeadline: {
      type: Date,
      required: [true, 'Registration deadline is required'],
      validate: {
        validator: function validateDeadline(value) {
          if (!this.date || !value) {
            return true;
          }
          return value <= this.date;
        },
        message: 'Registration deadline cannot be after the event date',
      },
    },
    maxCapacity: {
      type: Number,
      required: [true, 'Maximum capacity is required'],
      min: [1, 'Maximum capacity must be at least 1'],
      max: [10000, 'Maximum capacity cannot exceed 10000'],
      validate: {
        validator: Number.isInteger,
        message: 'Maximum capacity must be a whole number',
      },
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: [0, 'Registered count cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Registered count must be a whole number',
      },
    },
    status: {
      type: String,
      enum: {
        values: EVENT_STATUSES,
        message: `Status must be one of: ${EVENT_STATUSES.join(', ')}`,
      },
      default: 'upcoming',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Event creator is required'],
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Cancellation reason cannot exceed 500 characters'],
      default: null,
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.virtual('availableSeats').get(function getAvailableSeats() {
  return Math.max(0, this.maxCapacity - this.registeredCount);
});

eventSchema.index({ date: 1, status: 1 });
eventSchema.index({ category: 1, date: 1 });
eventSchema.index({ createdBy: 1, date: -1 });
eventSchema.index({ title: 'text', description: 'text', venue: 'text' });

const Event = mongoose.model('Event', eventSchema);

module.exports = { Event, EVENT_CATEGORIES, EVENT_STATUSES };
