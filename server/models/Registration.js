const mongoose = require('mongoose');

const REGISTRATION_STATUSES = Object.freeze(['registered', 'cancelled', 'attended']);

const registrationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event reference is required'],
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    status: {
      type: String,
      enum: {
        values: REGISTRATION_STATUSES,
        message: `Registration status must be one of: ${REGISTRATION_STATUSES.join(', ')}`,
      },
      default: 'registered',
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Unique compound index guarantees a student can never have duplicate
// registration records for the same event, even under concurrent requests.
registrationSchema.index({ event: 1, student: 1 }, { unique: true });
registrationSchema.index({ student: 1, registeredAt: -1 });
registrationSchema.index({ event: 1, status: 1 });

const Registration = mongoose.model('Registration', registrationSchema);

module.exports = { Registration, REGISTRATION_STATUSES };
