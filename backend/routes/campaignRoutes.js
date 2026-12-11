const router = require('express').Router();
const c = require('../controllers/campaignController');
const { protect, authorize } = require('../middleware/auth');
const validateObjectId = require('../middleware/validateObjectId');

const viewers = ['admin', 'sales_manager', 'marketing_manager'];
const editors = ['admin', 'marketing_manager'];

router.use(protect);
router.get('/', authorize(...viewers), c.getCampaigns);
router.post('/', authorize(...editors), c.createCampaign);
router.get('/:id', authorize(...viewers), validateObjectId('id'), c.getCampaign);
router.put('/:id', authorize(...editors), validateObjectId('id'), c.updateCampaign);
router.delete('/:id', authorize(...editors), validateObjectId('id'), c.deleteCampaign);
router.get('/:id/matches', authorize(...editors), validateObjectId('id'), c.getMatches);
router.post('/:id/accounts', authorize(...editors), validateObjectId('id'), c.addAccounts);
router.delete('/:id/accounts/:companyId', authorize(...editors), validateObjectId('id', 'companyId'), c.removeAccount);

module.exports = router;
