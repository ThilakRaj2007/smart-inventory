const router = require('express').Router();
const inventory = require('../controllers/inventoryController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/movements', inventory.listMovements);
router.get('/low-stock', inventory.listLowStock);
router.post('/movements', authorize('admin', 'inventory_manager'), inventory.recordMovement);

module.exports = router;
