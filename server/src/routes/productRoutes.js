const router = require('express').Router();
const products = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', products.listProducts);
router.get('/:id', products.getProduct);
router.post('/', authorize('admin', 'inventory_manager'), products.createProduct);
router.patch('/:id', authorize('admin', 'inventory_manager'), products.updateProduct);

module.exports = router;
