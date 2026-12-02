const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const orderService = require('../services/orderService');
const { validateOrderItems, isValidObjectId } = require('../validators/requestValidators');
const { ORDER_STATUSES } = require('../utils/constants');

const POPULATE_ORDER = [
  { path: 'createdBy', select: 'name email role' },
  { path: 'statusHistory.updatedBy', select: 'name email role' },
];

// GET /api/orders?status=&search=&from=&to=&page=&limit=
exports.listOrders = asyncHandler(async (req, res) => {
  const { status, search, from, to } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

  const filter = {};
  if (status) {
    if (!ORDER_STATUSES.includes(status)) throw new ApiError(400, 'Invalid order status filter.');
    filter.status = status;
  }
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ orderNumber: rx }, { customerName: rx }];
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
});

// GET /api/orders/:id
exports.getOrder = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid order ID.');
  const order = await Order.findById(req.params.id).populate(POPULATE_ORDER);
  if (!order) throw new ApiError(404, 'Order not found.');
  res.json({ success: true, data: order });
});

// POST /api/orders
exports.createOrder = asyncHandler(async (req, res) => {
  const { customerName, customerContact, items } = req.body;
  validateOrderItems(items);
  const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotencyKey;

  const { order, idempotentReplay } = await orderService.createOrder({
    customerName,
    customerContact,
    items,
    idempotencyKey,
    userId: req.user._id,
  });

  res.status(idempotentReplay ? 200 : 201).json({
    success: true,
    idempotentReplay,
    data: order,
  });
});

// POST /api/orders/:id/confirm
exports.confirmOrder = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid order ID.');
  const order = await orderService.confirmOrder({
    orderId: req.params.id,
    userId: req.user._id,
    note: req.body?.note,
  });
  res.json({ success: true, data: order });
});

// PATCH /api/orders/:id/status
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid order ID.');
  const { status, note } = req.body;
  if (!status) throw new ApiError(400, 'Target status is required.');

  const order = await orderService.advanceOrderStatus({
    orderId: req.params.id,
    nextStatus: status,
    userId: req.user._id,
    note,
  });
  res.json({ success: true, data: order });
});

// POST /api/orders/:id/cancel
exports.cancelOrder = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid order ID.');
  const order = await orderService.cancelOrder({
    orderId: req.params.id,
    userId: req.user._id,
    reason: req.body?.reason,
  });
  res.json({ success: true, data: order });
});
