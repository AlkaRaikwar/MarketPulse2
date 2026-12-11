const router = require('express').Router();
const c = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect);
router.get('/', c.getNotifications);
router.put('/read-all', c.markAllRead);
router.put('/:id/read', validateObjectId('id'), c.markRead);

module.exports = router;
