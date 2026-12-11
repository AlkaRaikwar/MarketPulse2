const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/activityController');
const { protect } = require('../middleware/auth');

// Public tracking endpoint (demo website) - rate limited
const trackLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false });

router.post('/', trackLimiter, c.recordActivity);
router.get('/', protect, c.getActivities);

module.exports = router;
