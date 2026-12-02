const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');

/**
 * Records a stock receipt (positive) or manual stock adjustment (+/-)
 * using atomic conditional updates so stock can never become negative.
 */
exports.adjustProductStock = async ({ productId, movementType, quantityChange, reason, referenceId = '', userId }) => {
  if (!['RECEIPT', 'ADJUSTMENT'].includes(movementType)) {
    throw new ApiError(400, 'Movement type must be RECEIPT or ADJUSTMENT.');
  }
  const delta = Number(quantityChange);
  if (!Number.isInteger(delta) || delta === 0) {
    throw new ApiError(400, 'Quantity change must be a non-zero integer.');
  }
  if (movementType === 'RECEIPT' && delta < 0) {
    throw new ApiError(400, 'Stock receipt quantity must be a positive integer.');
  }
  if (!reason || !String(reason).trim()) {
    throw new ApiError(400, 'A reason is required for all stock movements.');
  }

  const filter = { _id: productId };
  if (delta < 0) {
    filter.quantity = { $gte: Math.abs(delta) };
  }

  const updated = await Product.findOneAndUpdate(
    filter,
    { $inc: { quantity: delta } },
    { new: true }
  );

  if (!updated) {
    const exists = await Product.findById(productId);
    if (!exists) throw new ApiError(404, 'Product not found.');
    throw new ApiError(400, `Insufficient stock. Current available quantity is ${exists.quantity}.`);
  }

  const newQuantity = updated.quantity;
  const previousQuantity = newQuantity - delta;

  const movement = await StockMovement.create({
    productId: updated._id,
    movementType,
    quantity: delta,
    previousQuantity,
    newQuantity,
    referenceId: String(referenceId || '').trim(),
    reason: String(reason).trim(),
    updatedBy: userId,
  });

  return { product: updated, movement };
};
