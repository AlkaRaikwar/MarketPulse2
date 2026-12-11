const router = require('express').Router();
const { demoCompanies } = require('../controllers/activityController');

// Simulated company identities for the demonstration website
router.get('/demo-companies', demoCompanies);

module.exports = router;
