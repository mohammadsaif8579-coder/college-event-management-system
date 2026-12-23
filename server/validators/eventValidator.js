const { body, param, query } = require('express-validator');
const { EVENT_CATEGORIES, EVENT_STATUSES } = require('../models/Event');

const eventIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid event ID format.'),
];

const createEventValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Event title is required.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Event title must be between 3 and 150 characters.'),

  body('description')
    .trim()
    .notEmpty()
    .withMessage('Event description is required.')
    .isLength({ min: 10, max: 3000 })
    .withMessage('Event description must be between 10 and 3000 characters.'),

  body('category')
    .trim()
    .notEmpty()
    .withMessage('Event category is required.')
    .toLowerCase()
    .isIn(EVENT_CATEGORIES)
    .withMessage(`Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`),

  body('venue')
    .trim()
    .notEmpty()
    .withMessage('Event venue is required.')
    .isLength({ min: 2, max: 200 })
    .withMessage('Event venue must be between 2 and 200 characters.'),

  body('date')
    .notEmpty()
    .withMessage('Event date is required.')
    .isISO8601({ strict: true })
    .withMessage('Event date must be a valid ISO 8601 date string.')
    .custom((value) => {
      const eventDate = new Date(value);
      if (eventDate <= new Date()) {
        throw new Error('Event date must be in the future.');
      }
      return true;
    }),

  body('registrationDeadline')
    .notEmpty()
    .withMessage('Registration deadline is required.')
    .isISO8601({ strict: true })
    .withMessage('Registration deadline must be a valid ISO 8601 date string.')
    .custom((value, { req }) => {
      const deadline = new Date(value);
      const now = new Date();
      if (deadline <= now) {
        throw new Error('Registration deadline must be in the future.');
      }

      if (req.body.date) {
        const eventDate = new Date(req.body.date);
        if (!Number.isNaN(eventDate.getTime()) && deadline > eventDate) {
          throw new Error('Registration deadline cannot be after the event date.');
        }
      }

      return true;
    }),

  body('maxCapacity')
    .notEmpty()
    .withMessage('Maximum capacity is required.')
    .isInt({ min: 1, max: 10000 })
    .withMessage('Maximum capacity must be a whole number between 1 and 10000.')
    .toInt(),
];

const updateEventValidator = [
  param('id').isMongoId().withMessage('Invalid event ID format.'),

  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Event title must be between 3 and 150 characters.'),

  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 3000 })
    .withMessage('Event description must be between 10 and 3000 characters.'),

  body('category')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(EVENT_CATEGORIES)
    .withMessage(`Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`),

  body('venue')
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Event venue must be between 2 and 200 characters.'),

  body('date')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Event date must be a valid ISO 8601 date string.'),

  body('registrationDeadline')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Registration deadline must be a valid ISO 8601 date string.')
    .custom((value, { req }) => {
      if (req.body.date) {
        const deadline = new Date(value);
        const eventDate = new Date(req.body.date);
        if (!Number.isNaN(eventDate.getTime()) && deadline > eventDate) {
          throw new Error('Registration deadline cannot be after the event date.');
        }
      }
      return true;
    }),

  body('maxCapacity')
    .optional()
    .isInt({ min: 1, max: 10000 })
    .withMessage('Maximum capacity must be a whole number between 1 and 10000.')
    .toInt(),

  body('status')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(['upcoming', 'completed'])
    .withMessage('Status can only be updated to upcoming or completed. Use DELETE to cancel an event.'),
];

const cancelEventValidator = [
  param('id').isMongoId().withMessage('Invalid event ID format.'),

  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Cancellation reason cannot exceed 500 characters.'),
];

const ALLOWED_SORTS = ['date', '-date', 'createdAt', '-createdAt', 'title', '-title'];

const listEventsValidator = [
  query('search')
    .optional()
    .trim()
    .isLength({ max: 150 })
    .withMessage('Search query cannot exceed 150 characters.'),

  query('category')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(EVENT_CATEGORIES)
    .withMessage(`Category must be one of: ${EVENT_CATEGORIES.join(', ')}.`),

  query('status')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(EVENT_STATUSES)
    .withMessage(`Status must be one of: ${EVENT_STATUSES.join(', ')}.`),

  query('timeframe')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(['upcoming', 'past', 'all'])
    .withMessage('Timeframe must be one of: upcoming, past, all.'),

  query('date')
    .optional()
    .trim()
    .isISO8601()
    .withMessage('Date filter must be a valid date (e.g., YYYY-MM-DD).'),

  query('from')
    .optional()
    .trim()
    .isISO8601()
    .withMessage('from filter must be a valid date.'),

  query('to')
    .optional()
    .trim()
    .isISO8601()
    .withMessage('to filter must be a valid date.'),

  query('mine')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('mine filter must be true or false.'),

  query('sort')
    .optional()
    .trim()
    .isIn(ALLOWED_SORTS)
    .withMessage(`sort must be one of: ${ALLOWED_SORTS.join(', ')}.`),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be a positive integer.'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100.'),
];

module.exports = {
  eventIdParamValidator,
  createEventValidator,
  updateEventValidator,
  cancelEventValidator,
  listEventsValidator,
};
