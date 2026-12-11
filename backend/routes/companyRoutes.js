const router = require('express').Router();
const c = require('../controllers/companyController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

router.use(protect);
router.get('/', c.getCompanies);
router.get('/options', c.getOptions);
router.post('/', authorize('admin', 'sales_manager'), c.createCompany);
router.get('/:id', validateObjectId('id'), c.getCompany);
router.put('/:id', authorize('admin', 'sales_manager'), validateObjectId('id'), c.updateCompany);
router.put('/:id/restore', authorize('admin', 'sales_manager'), validateObjectId('id'), c.restoreCompany);
router.delete('/:id', authorize('admin', 'sales_manager'), validateObjectId('id'), c.deleteCompany);

module.exports = router;
