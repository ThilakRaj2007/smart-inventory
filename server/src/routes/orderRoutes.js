const router = require('express').Router();
const orders = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.get('/', orders.listOrders);
router.get('/:id', orders.getOrder);
router.post('/', authorize('admin', 'sales_employee'), orders.createOrder);
router.post('/:id/confirm', authorize('admin', 'sales_employee'), orders.confirmOrder);
router.patch('/:id/status', authorize('admin', 'sales_employee'), orders.updateOrderStatus);
router.post('/:id/cancel', authorize('admin', 'sales_employee'), orders.cancelOrder);

module.exports = router;
