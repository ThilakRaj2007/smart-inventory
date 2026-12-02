const crypto = require('crypto');
const Product = require('../models/Product');
const Order = require('../models/Order');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');

const POPULATE_ORDER = [
  { path: 'createdBy', select: 'name email role' },
  { path: 'statusHistory.updatedBy', select: 'name email role' },
];

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randPart}`;
}

/**
 * Creates a new order in 'Created' state with server-calculated totals
 * and immutable product/price snapshots.
 */
exports.createOrder = async ({ customerName, customerContact, items, idempotencyKey, userId }) => {
  if (!customerName || !String(customerName).trim()) {
    throw new ApiError(400, 'Customer name is required.');
  }

  if (idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey }).populate(POPULATE_ORDER);
    if (existing) return { order: existing, idempotentReplay: true };
  }

  const productIds = items.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let totalAmount = 0;
  const lineItems = [];
  const stockShortages = [];

  for (const item of items) {
    const prod = productMap.get(String(item.productId));
    if (!prod) {
      throw new ApiError(404, `Product not found: ${item.productId}`);
    }
    if (!prod.isActive) {
      throw new ApiError(400, `Product "${prod.name}" (${prod.SKU}) is inactive and cannot be ordered.`);
    }

    const qty = Number(item.quantity);
    if (prod.quantity < qty) {
      stockShortages.push({
        productId: prod._id,
        SKU: prod.SKU,
        name: prod.name,
        requested: qty,
        available: prod.quantity,
      });
    }

    const lineTotal = Math.round(prod.price * qty * 100) / 100;
    totalAmount = Math.round((totalAmount + lineTotal) * 100) / 100;

    lineItems.push({
      productId: prod._id,
      productNameSnapshot: prod.name,
      skuSnapshot: prod.SKU,
      unitPrice: prod.price,
      quantity: qty,
      lineTotal,
    });
  }

  if (stockShortages.length > 0) {
    throw new ApiError(400, 'Insufficient available stock for one or more items.', { shortages: stockShortages });
  }

  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    customerName: String(customerName).trim(),
    customerContact: String(customerContact || '').trim(),
    items: lineItems,
    totalAmount,
    status: 'Created',
    idempotencyKey: idempotencyKey || undefined,
    statusHistory: [
      {
        previousStatus: null,
        newStatus: 'Created',
        updatedBy: userId,
        note: 'Order created',
      },
    ],
    createdBy: userId,
  });

  return { order: await Order.findById(order._id).populate(POPULATE_ORDER), idempotentReplay: false };
};

/**
 * Atomically validates stock, deducts quantities across all line items (rolling back
 * any partial deductions if a concurrent order grabs the last stock), transitions
 * status from Created -> Confirmed, and logs StockMovements.
 */
exports.confirmOrder = async ({ orderId, userId, note = '' }) => {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found.');

  if (order.status !== 'Created') {
    throw new ApiError(400, `Cannot confirm order in "${order.status}" status. Only "Created" orders can be confirmed.`);
  }
  if (order.stockDeducted) {
    throw new ApiError(409, 'Stock has already been deducted for this order.');
  }

  const deducted = []; // track { productId, quantity, newQuantity } for rollback if needed

  try {
    for (const item of order.items) {
      const updatedProd = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          isActive: true,
          quantity: { $gte: item.quantity },
        },
        { $inc: { quantity: -item.quantity } },
        { new: true }
      );

      if (!updatedProd) {
        const currentProd = await Product.findById(item.productId);
        const avail = currentProd ? currentProd.quantity : 0;
        const active = currentProd ? currentProd.isActive : false;
        const reason = !currentProd
          ? 'Product no longer exists'
          : !active
            ? 'Product is inactive'
            : `Requested ${item.quantity}, available ${avail}`;
        throw new ApiError(400, `Insufficient stock to confirm "${item.productNameSnapshot}" (${item.skuSnapshot}): ${reason}.`);
      }

      deducted.push({
        productId: item.productId,
        quantity: item.quantity,
        newQuantity: updatedProd.quantity,
        previousQuantity: updatedProd.quantity + item.quantity,
      });
    }

    // Atomically flip order state from Created -> Confirmed
    const confirmedOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: 'Created', stockDeducted: false },
      {
        $set: { status: 'Confirmed', stockDeducted: true },
        $push: {
          statusHistory: {
            previousStatus: 'Created',
            newStatus: 'Confirmed',
            updatedBy: userId,
            note: note || 'Order confirmed and stock reserved/deducted',
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    ).populate(POPULATE_ORDER);

    if (!confirmedOrder) {
      throw new ApiError(409, 'Order state changed concurrently. Stock deduction rolled back.');
    }

    // Record stock movement audit entries
    await StockMovement.insertMany(
      deducted.map((d) => ({
        productId: d.productId,
        movementType: 'ORDER_DEDUCTION',
        quantity: -d.quantity,
        previousQuantity: d.previousQuantity,
        newQuantity: d.newQuantity,
        referenceId: confirmedOrder.orderNumber,
        reason: `Stock deducted on confirmation of order ${confirmedOrder.orderNumber}`,
        updatedBy: userId,
      }))
    );

    return confirmedOrder;
  } catch (err) {
    // Compensating rollback for any items already decremented before failure
    for (const d of deducted) {
      await Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.quantity } });
    }
    throw err;
  }
};

/**
 * Transitions Confirmed -> Processing or Processing -> Completed.
 */
exports.advanceOrderStatus = async ({ orderId, nextStatus, userId, note = '' }) => {
  const validTransitions = {
    Confirmed: 'Processing',
    Processing: 'Completed',
  };

  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found.');

  if (validTransitions[order.status] !== nextStatus) {
    throw new ApiError(400, `Invalid status transition from "${order.status}" to "${nextStatus}".`);
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    {
      $set: { status: nextStatus },
      $push: {
        statusHistory: {
          previousStatus: order.status,
          newStatus: nextStatus,
          updatedBy: userId,
          note: note || `Order moved to ${nextStatus}`,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  ).populate(POPULATE_ORDER);

  if (!updated) {
    throw new ApiError(409, 'Order status was updated concurrently. Please refresh and retry.');
  }

  return updated;
};

/**
 * Cancels an order in Created, Confirmed, or Processing state.
 * If stock was already deducted, atomically restores stock EXACTLY ONCE
 * and writes CANCEL_RESTORE audit records.
 */
exports.cancelOrder = async ({ orderId, userId, reason = '' }) => {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found.');

  if (order.status === 'Completed') {
    throw new ApiError(400, 'Completed orders cannot be cancelled.');
  }
  if (order.status === 'Cancelled') {
    throw new ApiError(400, 'Order is already cancelled.');
  }

  const shouldRestore = order.stockDeducted && !order.stockRestored;

  // Atomically mark order Cancelled (and stockRestored=true if applicable) first so concurrent cancel calls cannot double-restore
  const cancelledOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      status: { $in: ['Created', 'Confirmed', 'Processing'] },
      ...(shouldRestore ? { stockRestored: false } : {}),
    },
    {
      $set: {
        status: 'Cancelled',
        ...(shouldRestore ? { stockRestored: true } : {}),
      },
      $push: {
        statusHistory: {
          previousStatus: order.status,
          newStatus: 'Cancelled',
          updatedBy: userId,
          note: reason || 'Order cancelled',
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  ).populate(POPULATE_ORDER);

  if (!cancelledOrder) {
    throw new ApiError(409, 'Order could not be cancelled due to a concurrent update.');
  }

  if (shouldRestore) {
    const movements = [];
    for (const item of cancelledOrder.items) {
      const updatedProd = await Product.findByIdAndUpdate(
        item.productId,
        { $inc: { quantity: item.quantity } },
        { new: true }
      );
      if (updatedProd) {
        movements.push({
          productId: item.productId,
          movementType: 'CANCEL_RESTORE',
          quantity: item.quantity,
          previousQuantity: updatedProd.quantity - item.quantity,
          newQuantity: updatedProd.quantity,
          referenceId: cancelledOrder.orderNumber,
          reason: `Stock restored on cancellation of order ${cancelledOrder.orderNumber}${reason ? `: ${reason}` : ''}`,
          updatedBy: userId,
        });
      }
    }
    if (movements.length > 0) {
      await StockMovement.insertMany(movements);
    }
  }

  return cancelledOrder;
};
