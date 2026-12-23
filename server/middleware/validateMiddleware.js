const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Collects express-validator results and forwards a structured 400 ApiError
 * when any validation rule fails.
 */
const handleValidation = (req, _res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const formattedErrors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path || err.param || 'unknown',
    message: err.msg,
    location: err.location,
  }));

  return next(new ApiError(400, 'Validation failed.', formattedErrors));
};

module.exports = handleValidation;
