const router = require('express').Router();
const categories = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', categories.listCategories);
router.post('/', authorize('admin', 'inventory_manager'), categories.createCategory);
router.patch('/:id', authorize('admin', 'inventory_manager'), categories.updateCategory);

module.exports = router;
