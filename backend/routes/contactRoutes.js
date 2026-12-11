const router = require('express').Router();
const c = require('../controllers/contactController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect);
router.get('/', c.getContacts);
router.post('/', authorize('admin', 'sales_manager', 'sales_rep'), c.createContact);
router.put('/:id', authorize('admin', 'sales_manager', 'sales_rep'), validateObjectId('id'), c.updateContact);
router.delete('/:id', authorize('admin', 'sales_manager', 'sales_rep'), validateObjectId('id'), c.deleteContact);

module.exports = router;
