const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.validateEmail = (email) => {
  if (!email || !EMAIL_RE.test(String(email).trim())) {
    throw new ApiError(400, 'A valid email address is required.');
  }
};

exports.validateRole = (role) => {
  if (!ROLES.includes(role)) {
    throw new ApiError(400, `Role must be one of: ${ROLES.join(', ')}.`);
  }
};

exports.validateProductPayload = (body, isUpdate = false) => {
  const { name, SKU, categoryId, supplierId, price, quantity, reorderLevel } = body;

  if (!isUpdate || name !== undefined) {
    if (!name || !String(name).trim()) throw new ApiError(400, 'Product name is required.');
  }
  if (!isUpdate || SKU !== undefined) {
    if (!SKU || !String(SKU).trim()) throw new ApiError(400, 'Product SKU is required.');
  }
  if (!isUpdate || categoryId !== undefined) {
    if (!categoryId || !exports.isValidObjectId(categoryId)) {
      throw new ApiError(400, 'A valid categoryId is required.');
    }
  }
  if (!isUpdate || supplierId !== undefined) {
    if (!supplierId || !exports.isValidObjectId(supplierId)) {
      throw new ApiError(400, 'A valid supplierId is required.');
    }
  }
  if (!isUpdate || price !== undefined) {
    const numPrice = Number(price);
    if (Number.isNaN(numPrice) || numPrice < 0) {
      throw new ApiError(400, 'Price must be a non-negative number.');
    }
  }
  if (!isUpdate && quantity !== undefined) {
    const numQty = Number(quantity);
    if (!Number.isInteger(numQty) || numQty < 0) {
      throw new ApiError(400, 'Initial quantity must be a non-negative integer.');
    }
  }
  if (reorderLevel !== undefined) {
    const numReorder = Number(reorderLevel);
    if (!Number.isInteger(numReorder) || numReorder < 0) {
      throw new ApiError(400, 'Reorder level must be a non-negative integer.');
    }
  }
};

exports.validateOrderItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'Order must include at least one line item.');
  }
  const seen = new Set();
  for (const item of items) {
    if (!item.productId || !exports.isValidObjectId(item.productId)) {
      throw new ApiError(400, 'Each order item must have a valid productId.');
    }
    const key = String(item.productId);
    if (seen.has(key)) {
      throw new ApiError(400, 'Duplicate product in order line items. Combine quantities into a single line.');
    }
    seen.add(key);

    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      throw new ApiError(400, 'Order item quantity must be an integer of at least 1.');
    }
  }
};
