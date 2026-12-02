const router = require('express').Router();
const suppliers = require('../controllers/supplierController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', suppliers.listSuppliers);
router.post('/', authorize('admin', 'inventory_manager'), suppliers.createSupplier);
router.patch('/:id', authorize('admin', 'inventory_manager'), suppliers.updateSupplier);

module.exports = router;
