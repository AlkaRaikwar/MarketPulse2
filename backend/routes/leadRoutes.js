const router = require('express').Router();
const c = require('../controllers/leadController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect, authorize('admin', 'sales_manager', 'sales_rep'));
router.get('/', c.getLeads);
router.post('/', c.createLead);
router.get('/:id', validateObjectId('id'), c.getLead);
router.put('/:id', validateObjectId('id'), c.updateLead);
router.post('/:id/notes', validateObjectId('id'), c.addNote);
router.delete('/:id', authorize('admin', 'sales_manager'), validateObjectId('id'), c.deleteLead);

module.exports = router;
