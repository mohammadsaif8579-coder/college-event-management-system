const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');
const { User } = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, parsePagination } = require('../utils/queryHelpers');

const releaseSeatSafely = async (eventId) =>
  Event.findOneAndUpdate(
    { _id: eventId, registeredCount: { $gt: 0 } },
    { $inc: { registeredCount: -1 } },
    { returnDocument: 'after' }
  );

/**
 * @desc    Register authenticated student for an upcoming event
 *          Uses atomic conditional increment + unique index with rollback
 *          to prevent overbooking and duplicate registrations under concurrency.
 * @route   POST /api/events/:id/register
 * @access  Private (student)
 */
const registerForEvent = asyncHandler(async (req, res) => {
  const eventId = req.params.id;
  const studentId = req.user._id;
  const now = new Date();

  // Step 1: Atomically reserve one seat only if the event is upcoming,
  // before its deadline, before its start date, and below maxCapacity.
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'upcoming',
      date: { $gt: now },
      registrationDeadline: { $gte: now },
      $expr: { $lt: ['$registeredCount', '$maxCapacity'] },
    },
    { $inc: { registeredCount: 1 } },
    { returnDocument: 'after' }
  );

  if (!reservedEvent) {
    const [event, existingRegistration] = await Promise.all([
      Event.findById(eventId).lean(),
      Registration.findOne({ event: eventId, student: studentId }).lean(),
    ]);

    if (!event) {
      throw new ApiError(404, 'Event not found.');
    }

    if (event.status === 'cancelled') {
      throw new ApiError(400, 'Cannot register for a cancelled event.');
    }

    if (event.status === 'completed' || event.date <= now) {
      throw new ApiError(400, 'Cannot register for an event that has already started or ended.');
    }

    if (event.registrationDeadline < now) {
      throw new ApiError(400, 'Registration deadline for this event has passed.');
    }

    if (existingRegistration && existingRegistration.status !== 'cancelled') {
      throw new ApiError(409, 'You are already registered for this event.');
    }

    if (event.registeredCount >= event.maxCapacity) {
      throw new ApiError(409, 'This event has reached maximum capacity.');
    }

    throw new ApiError(409, 'Registration could not be completed. Please try again.');
  }

  // Step 2: Create the registration record (enforced by unique { event, student } index).
  // If a previously cancelled record exists, reactivate it atomically.
  let registration;
  let wasReactivated = false;

  try {
    registration = await Registration.create({
      event: eventId,
      student: studentId,
      status: 'registered',
      registeredAt: now,
      cancelledAt: null,
    });
  } catch (err) {
    if (err.code === 11000) {
      const reactivated = await Registration.findOneAndUpdate(
        {
          event: eventId,
          student: studentId,
          status: 'cancelled',
        },
        {
          $set: {
            status: 'registered',
            registeredAt: now,
            cancelledAt: null,
          },
        },
        { returnDocument: 'after' }
      );

      if (reactivated) {
        registration = reactivated;
        wasReactivated = true;
      } else {
        await releaseSeatSafely(eventId);
        throw new ApiError(409, 'You are already registered for this event.');
      }
    } else {
      await releaseSeatSafely(eventId);
      throw err;
    }
  }

  await registration.populate({
    path: 'event',
    select: 'title category venue date registrationDeadline maxCapacity registeredCount status',
  });

  res.status(wasReactivated ? 200 : 201).json({
    success: true,
    message: wasReactivated
      ? 'Registration re-activated successfully.'
      : 'Registered for event successfully.',
    data: {
      registration,
      availableSeats: Math.max(0, reservedEvent.maxCapacity - reservedEvent.registeredCount),
    },
  });
});

/**
 * @desc    Get current student's own registrations
 * @route   GET /api/registrations/my
 * @access  Private (student)
 */
const getMyRegistrations = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const { page, limit, skip } = parsePagination(req.query, 10, 100);

  const filter = { student: req.user._id };
  if (status) {
    filter.status = status.toLowerCase();
  }

  const [registrations, total] = await Promise.all([
    Registration.find(filter)
      .populate({
        path: 'event',
        select:
          'title description category venue date registrationDeadline maxCapacity registeredCount status createdBy',
        populate: {
          path: 'createdBy',
          select: 'name email department',
        },
      })
      .sort({ registeredAt: -1 })
      .skip(skip)
      .limit(limit),
    Registration.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { registrations },
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

/**
 * @desc    Cancel a student's event registration
 * @route   DELETE /api/registrations/:id
 * @access  Private (registration owner student, or admin)
 */
const cancelRegistration = asyncHandler(async (req, res) => {
  const registrationId = req.params.id;
  const existing = await Registration.findById(registrationId);

  if (!existing) {
    throw new ApiError(404, 'Registration not found.');
  }

  if (req.user.role !== 'admin' && existing.student.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You are authorized to cancel only your own registrations.');
  }

  if (existing.status === 'cancelled') {
    throw new ApiError(400, 'This registration has already been cancelled.');
  }

  if (existing.status === 'attended') {
    throw new ApiError(400, 'Cannot cancel a registration that has already been marked attended.');
  }

  const event = await Event.findById(existing.event).lean();
  if (!event) {
    throw new ApiError(404, 'Associated event not found.');
  }

  if (event.status === 'cancelled') {
    throw new ApiError(400, 'This event has already been cancelled.');
  }

  if (event.status === 'completed' || event.date <= new Date()) {
    throw new ApiError(400, 'Cannot cancel registration for an event that has already started or ended.');
  }

  // Atomically transition from registered -> cancelled so concurrent cancels
  // cannot decrement registeredCount more than once.
  const cancelledRegistration = await Registration.findOneAndUpdate(
    {
      _id: existing._id,
      status: 'registered',
    },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  ).populate('event', 'title category venue date status maxCapacity registeredCount');

  if (!cancelledRegistration) {
    throw new ApiError(400, 'This registration has already been cancelled or cannot be modified.');
  }

  const updatedEvent = await releaseSeatSafely(cancelledRegistration.event._id);
  if (updatedEvent && cancelledRegistration.event) {
    cancelledRegistration.event.registeredCount = updatedEvent.registeredCount;
  }

  res.status(200).json({
    success: true,
    message: 'Registration cancelled successfully.',
    data: { registration: cancelledRegistration },
  });
});

/**
 * @desc    Organizer/Admin dashboard view of registrations for a specific event
 * @route   GET /api/events/:id/registrations
 * @access  Private (event owner organizer, admin)
 */
const getEventRegistrations = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const { page, limit, skip } = parsePagination(req.query, 20, 100);

  const event = await Event.findById(req.params.id).populate('createdBy', 'name email role');
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  if (
    req.user.role !== 'admin' &&
    (!event.createdBy || event.createdBy._id.toString() !== req.user._id.toString())
  ) {
    throw new ApiError(403, 'You are authorized to view registrations only for your own events.');
  }

  const filter = { event: event._id };

  if (status) {
    filter.status = status.toLowerCase();
  }

  if (search) {
    const safeRegex = { $regex: escapeRegex(search), $options: 'i' };
    const matchedStudents = await User.find({
      $or: [{ name: safeRegex }, { email: safeRegex }],
    })
      .select('_id')
      .lean();

    filter.student = { $in: matchedStudents.map((student) => student._id) };
  }

  const [registrations, total, statusSummaryRows] = await Promise.all([
    Registration.find(filter)
      .populate('student', 'name email department studentId role')
      .sort({ registeredAt: -1 })
      .skip(skip)
      .limit(limit),
    Registration.countDocuments(filter),
    Registration.aggregate([
      { $match: { event: event._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const statusCounts = {
    registered: 0,
    cancelled: 0,
    attended: 0,
  };

  for (const row of statusSummaryRows) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
      statusCounts[row._id] = row.count;
    }
  }

  const totalRegistrations =
    statusCounts.registered + statusCounts.cancelled + statusCounts.attended;

  res.status(200).json({
    success: true,
    data: {
      event: {
        _id: event._id,
        title: event.title,
        category: event.category,
        venue: event.venue,
        date: event.date,
        registrationDeadline: event.registrationDeadline,
        status: event.status,
        maxCapacity: event.maxCapacity,
        registeredCount: event.registeredCount,
        availableSeats: event.availableSeats,
      },
      summary: {
        totalRegistrations,
        activeRegistrations: statusCounts.registered,
        cancelledRegistrations: statusCounts.cancelled,
        attendedRegistrations: statusCounts.attended,
        availableSeats: event.availableSeats,
      },
      registrations,
    },
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

module.exports = {
  registerForEvent,
  getMyRegistrations,
  cancelRegistration,
  getEventRegistrations,
};
