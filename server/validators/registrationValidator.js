const { param, query } = require('express-validator');
const { REGISTRATION_STATUSES } = require('../models/Registration');

const registerForEventValidator = [
  param('id').isMongoId().withMessage('Invalid event ID format.'),
];

const registrationIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid registration ID format.'),
];

const myRegistrationsValidator = [
  query('status')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(REGISTRATION_STATUSES)
    .withMessage(`Status must be one of: ${REGISTRATION_STATUSES.join(', ')}.`),

  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be a positive integer.'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100.'),
];

const eventRegistrationsValidator = [
  param('id').isMongoId().withMessage('Invalid event ID format.'),

  query('search')
    .optional()
    .trim()
    .isLength({ max: 150 })
    .withMessage('Search query cannot exceed 150 characters.'),

  query('status')
    .optional()
    .trim()
    .toLowerCase()
    .isIn(REGISTRATION_STATUSES)
    .withMessage(`Status must be one of: ${REGISTRATION_STATUSES.join(', ')}.`),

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
  registerForEventValidator,
  registrationIdParamValidator,
  myRegistrationsValidator,
  eventRegistrationsValidator,
};
