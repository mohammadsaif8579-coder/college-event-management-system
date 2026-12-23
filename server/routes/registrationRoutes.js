const express = require('express');
const {
  getMyRegistrations,
  cancelRegistration,
} = require('../controllers/registrationController');
const { protect, authorize } = require('../middleware/authMiddleware');
const handleValidation = require('../middleware/validateMiddleware');
const {
  myRegistrationsValidator,
  registrationIdParamValidator,
} = require('../validators/registrationValidator');

const router = express.Router();

router.get(
  '/my',
  protect,
  authorize('student'),
  myRegistrationsValidator,
  handleValidation,
  getMyRegistrations
);

router.delete(
  '/:id',
  protect,
  authorize('student', 'admin'),
  registrationIdParamValidator,
  handleValidation,
  cancelRegistration
);

module.exports = router;
