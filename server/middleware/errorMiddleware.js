const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

const notFound = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error.';
  let errors = err.errors || null;

  // Malformed JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Invalid JSON payload in request body.';
  }

  // Mongoose invalid ObjectId / cast error
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}: '${err.value}'.`;
    errors = [{ field: err.path, message }];
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed.';
    errors = Object.values(err.errors).map((fieldErr) => ({
      field: fieldErr.path,
      message: fieldErr.message,
    }));
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldList = duplicateFields.length > 0 ? duplicateFields.join(', ') : 'field';
    message = `Duplicate value detected for ${fieldList}.`;
    errors = duplicateFields.map((field) => ({
      field,
      message: `A record with this ${field} already exists.`,
    }));
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired. Please log in again.';
  }

  // Avoid leaking internal error messages in production for unexpected 500s
  if (statusCode === 500 && env.nodeEnv === 'production' && !err.isOperational) {
    message = 'An unexpected server error occurred.';
    errors = null;
  }

  if (env.nodeEnv !== 'production' && statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  const responseBody = {
    success: false,
    message,
  };

  if (errors && errors.length > 0) {
    responseBody.errors = errors;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    responseBody.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
};

module.exports = {
  notFound,
  errorHandler,
};
