const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

const generateToken = (user) => {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
      issuer: 'college-event-management-api',
    }
  );
};

module.exports = generateToken;
