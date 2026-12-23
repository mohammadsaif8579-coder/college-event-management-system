const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, parsePagination, parseDayRange } = require('../utils/queryHelpers');

const ensureCanManageEvent = (event, user) => {
  if (user.role === 'admin') {
    return;
  }

  if (
    user.role === 'organizer' &&
    event.createdBy &&
    event.createdBy.toString() === user._id.toString()
  ) {
    return;
  }

  throw new ApiError(403, 'You are not authorized to manage this event.');
};

/**
 * @desc    Create a new college event
 * @route   POST /api/events
 * @access  Private (organizer, admin)
 */
const createEvent = asyncHandler(async (req, res) => {
  const { title, description, category, venue, date, registrationDeadline, maxCapacity } = req.body;

  const event = await Event.create({
    title,
    description,
    category,
    venue,
    date: new Date(date),
    registrationDeadline: new Date(registrationDeadline),
    maxCapacity,
    registeredCount: 0,
    status: 'upcoming',
    createdBy: req.user._id,
  });

  await event.populate('createdBy', 'name email role department');

  res.status(201).json({
    success: true,
    message: 'Event created successfully.',
    data: { event },
  });
});

/**
 * @desc    Get all events with filtering, search, timeframe, and pagination
 * @route   GET /api/events
 * @access  Public (supports ?mine=true for authenticated organizers/admins)
 */
const getEvents = asyncHandler(async (req, res) => {
  const { search, category, status, timeframe, date, from, to, mine, sort } = req.query;
  const { page, limit, skip } = parsePagination(req.query, 10, 100);

  const filter = {};
  const now = new Date();

  if (mine === 'true') {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required to view your created events.');
    }
    if (!['organizer', 'admin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only organizers and admins can filter by created events.');
    }
    filter.createdBy = req.user._id;
  }

  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: 'i' };
  }

  if (category) {
    filter.category = category.toLowerCase();
  }

  if (status) {
    filter.status = status.toLowerCase();
  }

  const dateFilter = {};

  if (timeframe === 'upcoming') {
    dateFilter.$gt = now;
    if (!status) {
      filter.status = 'upcoming';
    }
  } else if (timeframe === 'past') {
    dateFilter.$lt = now;
  }

  if (date) {
    const range = parseDayRange(date);
    if (!range) {
      throw new ApiError(400, 'Invalid date filter format. Use YYYY-MM-DD or an ISO date.');
    }
    dateFilter.$gte = dateFilter.$gte && dateFilter.$gte > range.start ? dateFilter.$gte : range.start;
    dateFilter.$lte = dateFilter.$lte && dateFilter.$lte < range.end ? dateFilter.$lte : range.end;
  }

  if (from) {
    const fromDate = new Date(from);
    if (Number.isNaN(fromDate.getTime())) {
      throw new ApiError(400, 'Invalid from date filter.');
    }
    dateFilter.$gte = dateFilter.$gte && dateFilter.$gte > fromDate ? dateFilter.$gte : fromDate;
  }

  if (to) {
    const toRange = parseDayRange(to);
    if (!toRange) {
      throw new ApiError(400, 'Invalid to date filter.');
    }
    dateFilter.$lte = dateFilter.$lte && dateFilter.$lte < toRange.end ? dateFilter.$lte : toRange.end;
  }

  if (Object.keys(dateFilter).length > 0) {
    filter.date = dateFilter;
  }

  let sortOption = { date: 1 };
  if (sort) {
    const isDesc = sort.startsWith('-');
    const field = isDesc ? sort.slice(1) : sort;
    sortOption = { [field]: isDesc ? -1 : 1 };
  } else if (timeframe === 'past') {
    sortOption = { date: -1 };
  }

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('createdBy', 'name email role department')
      .sort(sortOption)
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { events },
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

/**
 * @desc    Get single event by ID
 * @route   GET /api/events/:id
 * @access  Public
 */
const getEventById = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id).populate(
    'createdBy',
    'name email role department'
  );

  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  res.status(200).json({
    success: true,
    data: { event },
  });
});

/**
 * @desc    Update an event
 * @route   PUT /api/events/:id
 * @access  Private (event owner organizer, admin)
 */
const updateEvent = asyncHandler(async (req, res) => {
  const existingEvent = await Event.findById(req.params.id);

  if (!existingEvent) {
    throw new ApiError(404, 'Event not found.');
  }

  ensureCanManageEvent(existingEvent, req.user);

  if (existingEvent.status === 'cancelled') {
    throw new ApiError(400, 'Cancelled events cannot be updated.');
  }

  const { title, description, category, venue, date, registrationDeadline, maxCapacity, status } =
    req.body;

  const updates = {};

  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (category !== undefined) updates.category = category;
  if (venue !== undefined) updates.venue = venue;
  if (status !== undefined) updates.status = status;

  const effectiveDate = date !== undefined ? new Date(date) : existingEvent.date;
  const effectiveDeadline =
    registrationDeadline !== undefined
      ? new Date(registrationDeadline)
      : existingEvent.registrationDeadline;

  const now = new Date();
  if (date !== undefined && effectiveDate <= now && (status || existingEvent.status) === 'upcoming') {
    throw new ApiError(400, 'Event date for an upcoming event must be in the future.');
  }

  if (effectiveDeadline > effectiveDate) {
    throw new ApiError(400, 'Registration deadline cannot be after the event date.');
  }

  if (date !== undefined) updates.date = effectiveDate;
  if (registrationDeadline !== undefined) updates.registrationDeadline = effectiveDeadline;

  const query = { _id: existingEvent._id, status: { $ne: 'cancelled' } };

  if (maxCapacity !== undefined) {
    updates.maxCapacity = maxCapacity;
    // Enforce atomically so concurrent registrations cannot push registeredCount above maxCapacity
    query.registeredCount = { $lte: maxCapacity };
  }

  const updatedEvent = await Event.findOneAndUpdate(
    query,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  ).populate('createdBy', 'name email role department');

  if (!updatedEvent) {
    const latest = await Event.findById(existingEvent._id).lean();
    if (!latest) {
      throw new ApiError(404, 'Event not found.');
    }
    if (latest.status === 'cancelled') {
      throw new ApiError(400, 'Cancelled events cannot be updated.');
    }
    if (maxCapacity !== undefined && latest.registeredCount > maxCapacity) {
      throw new ApiError(
        400,
        `Cannot reduce maximum capacity below current active registrations (${latest.registeredCount}).`
      );
    }
    throw new ApiError(409, 'Event could not be updated due to a concurrent modification.');
  }

  res.status(200).json({
    success: true,
    message: 'Event updated successfully.',
    data: { event: updatedEvent },
  });
});

/**
 * @desc    Cancel an event and mark its active registrations as cancelled
 * @route   DELETE /api/events/:id
 * @access  Private (event owner organizer, admin)
 */
const cancelEvent = asyncHandler(async (req, res) => {
  const existingEvent = await Event.findById(req.params.id);

  if (!existingEvent) {
    throw new ApiError(404, 'Event not found.');
  }

  ensureCanManageEvent(existingEvent, req.user);

  const now = new Date();
  const cancellationReason =
    req.body && req.body.reason ? req.body.reason.trim() : null;

  const cancelledEvent = await Event.findOneAndUpdate(
    { _id: existingEvent._id, status: { $ne: 'cancelled' } },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: now,
        cancelledBy: req.user._id,
        cancellationReason,
        registeredCount: 0,
      },
    },
    { returnDocument: 'after' }
  ).populate('createdBy', 'name email role department');

  if (!cancelledEvent) {
    throw new ApiError(400, 'This event has already been cancelled.');
  }

  const registrationResult = await Registration.updateMany(
    { event: cancelledEvent._id, status: 'registered' },
    { $set: { status: 'cancelled', cancelledAt: now } }
  );

  res.status(200).json({
    success: true,
    message: 'Event cancelled successfully.',
    data: {
      event: cancelledEvent,
      affectedRegistrations: registrationResult.modifiedCount,
    },
  });
});

module.exports = {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  cancelEvent,
};
