const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    throw new ApiError(401, 'Invalid authorization header format. Use: Bearer <token>');
  }

  return parts[1];
};

const loadUserFromToken = async (token) => {
  const decoded = jwt.verify(token, env.jwtSecret, {
    issuer: 'college-event-management-api',
  });

  if (!decoded || !decoded.id) {
    throw new ApiError(401, 'Invalid authentication token.');
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    throw new ApiError(401, 'Account associated with this token no longer exists.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  return user;
};

/**
 * Requires a valid JWT bearer token and populates req.user.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please provide a valid Bearer token.');
  }

  req.user = await loadUserFromToken(token);
  next();
});

/**
 * Populates req.user when a Bearer token is supplied, otherwise continues
 * anonymously. If a token IS provided and is invalid, rejects with 401.
 */
const optionalProtect = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    req.user = null;
    return next();
  }

  req.user = await loadUserFromToken(token);
  next();
});

/**
 * Restricts route access to users having one of the specified roles.
 */
const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(
        403,
        `Access denied. This action requires one of the following roles: ${allowedRoles.join(', ')}.`
      )
    );
  }

  next();
};

module.exports = {
  protect,
  optionalProtect,
  authorize,
};
