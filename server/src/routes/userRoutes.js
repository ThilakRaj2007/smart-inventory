const router = require('express').Router();
const users = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect, authorize('admin'));
router.get('/', users.listUsers);
router.post('/', users.createUser);
router.patch('/:id', users.updateUser);

module.exports = router;
