const express = require('express');
const {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  cancelEvent,
} = require('../controllers/eventController');
const {
  registerForEvent,
  getEventRegistrations,
} = require('../controllers/registrationController');
const { protect, optionalProtect, authorize } = require('../middleware/authMiddleware');
const handleValidation = require('../middleware/validateMiddleware');
const {
  eventIdParamValidator,
  createEventValidator,
  updateEventValidator,
  cancelEventValidator,
  listEventsValidator,
} = require('../validators/eventValidator');
const {
  registerForEventValidator,
  eventRegistrationsValidator,
} = require('../validators/registrationValidator');

const router = express.Router();

router
  .route('/')
  .get(optionalProtect, listEventsValidator, handleValidation, getEvents)
  .post(protect, authorize('organizer', 'admin'), createEventValidator, handleValidation, createEvent);

router
  .route('/:id')
  .get(eventIdParamValidator, handleValidation, getEventById)
  .put(protect, authorize('organizer', 'admin'), updateEventValidator, handleValidation, updateEvent)
  .delete(
    protect,
    authorize('organizer', 'admin'),
    cancelEventValidator,
    handleValidation,
    cancelEvent
  );

// Event registration & organizer dashboard routes scoped to an event
router.post(
  '/:id/register',
  protect,
  authorize('student'),
  registerForEventValidator,
  handleValidation,
  registerForEvent
);

router.get(
  '/:id/registrations',
  protect,
  authorize('organizer', 'admin'),
  eventRegistrationsValidator,
  handleValidation,
  getEventRegistrations
);

module.exports = router;
