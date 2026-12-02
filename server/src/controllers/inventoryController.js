const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { adjustProductStock } = require('../services/inventoryService');
const { isValidObjectId } = require('../validators/requestValidators');
const { MOVEMENT_TYPES } = require('../utils/constants');

// GET /api/inventory/movements?productId=&movementType=&page=&limit=
exports.listMovements = asyncHandler(async (req, res) => {
  const { productId, movementType } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 100);

  const filter = {};
  if (productId) {
    if (!isValidObjectId(productId)) throw new ApiError(400, 'Invalid productId filter.');
    filter.productId = productId;
  }
  if (movementType) {
    if (!MOVEMENT_TYPES.includes(movementType)) throw new ApiError(400, 'Invalid movementType filter.');
    filter.movementType = movementType;
  }

  const [items, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('productId', 'name SKU')
      .populate('updatedBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
});

// GET /api/inventory/low-stock
exports.listLowStock = asyncHandler(async (req, res) => {
  const items = await Product.find({
    isActive: true,
    $expr: { $lte: ['$quantity', '$reorderLevel'] },
  })
    .populate('categoryId', 'categoryName')
    .populate('supplierId', 'supplierName email phone')
    .sort({ quantity: 1 });

  res.json({ success: true, data: items });
});

// POST /api/inventory/movements  (Record stock receipt or adjustment)
exports.recordMovement = asyncHandler(async (req, res) => {
  const { productId, movementType, quantityChange, reason, referenceId } = req.body;
  if (!productId || !isValidObjectId(productId)) {
    throw new ApiError(400, 'A valid productId is required.');
  }

  const result = await adjustProductStock({
    productId,
    movementType,
    quantityChange,
    reason,
    referenceId,
    userId: req.user._id,
  });

  const populatedMovement = await StockMovement.findById(result.movement._id)
    .populate('productId', 'name SKU')
    .populate('updatedBy', 'name email role');

  res.status(201).json({
    success: true,
    data: {
      product: result.product,
      movement: populatedMovement,
    },
  });
});
