const router = require('express').Router();
const { getDashboardStats } = require('../controllers/organizationController');
const { protect, authorize } = require('../middleware/auth');

router.get('/stats', protect, authorize('SUPER_ADMIN', 'HR_MANAGER'), getDashboardStats);

module.exports = router;
