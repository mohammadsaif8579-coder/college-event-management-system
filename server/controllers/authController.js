const { User } = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');

/**
 * @desc    Register a new student account
 * @route   POST /api/auth/register
 * @access  Public (students only; organizer/admin roles cannot self-register)
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, department, studentId, role } = req.body;

  if (role && role !== 'student') {
    throw new ApiError(
      403,
      'Public registration is restricted to student accounts. Organizer and admin accounts must be provisioned by an administrator.'
    );
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
  if (existingEmail) {
    throw new ApiError(409, 'An account with this email address already exists.');
  }

  const normalizedStudentId = studentId ? studentId.trim().toUpperCase() : undefined;
  if (normalizedStudentId) {
    const existingStudentId = await User.findOne({ studentId: normalizedStudentId }).lean();
    if (existingStudentId) {
      throw new ApiError(409, 'An account with this student ID already exists.');
    }
  }

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: 'student',
    department: department || undefined,
    studentId: normalizedStudentId,
  });

  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message: 'Student account registered successfully.',
    data: {
      user,
      token,
    },
  });
});

/**
 * @desc    Authenticate user (student, organizer, or admin) and return JWT
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  const token = generateToken(user);

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      user: user.toJSON(),
      token,
    },
  });
});

/**
 * @desc    Get current authenticated user's profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

module.exports = {
  register,
  login,
  getMe,
};
