const router = require('express').Router();
const reports = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.get('/summary', reports.getSummaryReport);

module.exports = router;
