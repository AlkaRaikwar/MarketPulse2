const router = require('express').Router();
const c = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect);
router.get('/', authorize('admin', 'sales_manager'), c.getUsers);
router.post('/', authorize('admin'), c.createUser);
router.put('/:id', authorize('admin'), validateObjectId('id'), c.updateUser);
router.delete('/:id', authorize('admin'), validateObjectId('id'), c.deleteUser);

module.exports = router;
