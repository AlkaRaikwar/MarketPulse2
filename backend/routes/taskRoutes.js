const router = require('express').Router();
const c = require('../controllers/taskController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect, authorize('admin', 'sales_manager', 'sales_rep'));
router.get('/', c.getTasks);
router.post('/', c.createTask);
router.put('/:id', validateObjectId('id'), c.updateTask);
router.put('/:id/complete', validateObjectId('id'), c.completeTask);
router.delete('/:id', validateObjectId('id'), c.deleteTask);

module.exports = router;
