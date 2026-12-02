const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const StockMovement = require('../models/StockMovement');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validateProductPayload, isValidObjectId } = require('../validators/requestValidators');

const POPULATE_PRODUCT = [
  { path: 'categoryId', select: 'categoryName isActive' },
  { path: 'supplierId', select: 'supplierName email phone isActive' },
];

// GET /api/products?search=&categoryId=&supplierId=&lowStock=&isActive=&sort=&page=&limit=
exports.listProducts = asyncHandler(async (req, res) => {
  const { search, categoryId, supplierId, lowStock, isActive, sort = '-createdAt' } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

  const filter = {};
  if (categoryId) {
    if (!isValidObjectId(categoryId)) throw new ApiError(400, 'Invalid categoryId filter.');
    filter.categoryId = categoryId;
  }
  if (supplierId) {
    if (!isValidObjectId(supplierId)) throw new ApiError(400, 'Invalid supplierId filter.');
    filter.supplierId = supplierId;
  }
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true';
  }
  if (lowStock === 'true') {
    filter.$expr = { $lte: ['$quantity', '$reorderLevel'] };
  }
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { SKU: rx }];
  }

  const allowedSorts = {
    name: { name: 1 },
    '-name': { name: -1 },
    price: { price: 1 },
    '-price': { price: -1 },
    quantity: { quantity: 1 },
    '-quantity': { quantity: -1 },
    SKU: { SKU: 1 },
    '-createdAt': { createdAt: -1 },
  };
  const sortSpec = allowedSorts[sort] || { createdAt: -1 };

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate(POPULATE_PRODUCT)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
});

// GET /api/products/:id
exports.getProduct = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid product ID.');
  const product = await Product.findById(req.params.id).populate(POPULATE_PRODUCT);
  if (!product) throw new ApiError(404, 'Product not found.');
  res.json({ success: true, data: product });
});

// POST /api/products
exports.createProduct = asyncHandler(async (req, res) => {
  validateProductPayload(req.body, false);
  const { name, SKU, categoryId, supplierId, price, quantity = 0, reorderLevel = 10 } = req.body;

  const [category, supplier] = await Promise.all([
    Category.findById(categoryId),
    Supplier.findById(supplierId),
  ]);
  if (!category || !category.isActive) throw new ApiError(400, 'Selected category does not exist or is inactive.');
  if (!supplier || !supplier.isActive) throw new ApiError(400, 'Selected supplier does not exist or is inactive.');

  const normalizedSku = String(SKU).toUpperCase().trim();
  if (await Product.findOne({ SKU: normalizedSku })) {
    throw new ApiError(409, `A product with SKU "${normalizedSku}" already exists.`);
  }

  const initialQty = Number(quantity) || 0;
  const product = await Product.create({
    name: String(name).trim(),
    SKU: normalizedSku,
    categoryId,
    supplierId,
    price: Number(price),
    quantity: initialQty,
    reorderLevel: Number(reorderLevel),
    isActive: true,
  });

  if (initialQty > 0) {
    await StockMovement.create({
      productId: product._id,
      movementType: 'RECEIPT',
      quantity: initialQty,
      previousQuantity: 0,
      newQuantity: initialQty,
      referenceId: 'OPENING-STOCK',
      reason: 'Initial opening stock on product creation',
      updatedBy: req.user._id,
    });
  }

  const populated = await Product.findById(product._id).populate(POPULATE_PRODUCT);
  res.status(201).json({ success: true, data: populated });
});

// PATCH /api/products/:id  (Note: direct quantity edits are blocked here; use /api/inventory/movements for audited stock updates)
exports.updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid product ID.');
  validateProductPayload(req.body, true);

  if (req.body.quantity !== undefined) {
    throw new ApiError(400, 'Direct quantity modification is not allowed. Record a stock receipt or adjustment via Inventory.');
  }

  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'Product not found.');

  const { name, SKU, categoryId, supplierId, price, reorderLevel, isActive } = req.body;

  if (name !== undefined) product.name = String(name).trim();
  if (SKU !== undefined) {
    const normalizedSku = String(SKU).toUpperCase().trim();
    const dup = await Product.findOne({ SKU: normalizedSku, _id: { $ne: id } });
    if (dup) throw new ApiError(409, `A product with SKU "${normalizedSku}" already exists.`);
    product.SKU = normalizedSku;
  }
  if (categoryId !== undefined) {
    const cat = await Category.findById(categoryId);
    if (!cat) throw new ApiError(400, 'Selected category does not exist.');
    product.categoryId = categoryId;
  }
  if (supplierId !== undefined) {
    const sup = await Supplier.findById(supplierId);
    if (!sup) throw new ApiError(400, 'Selected supplier does not exist.');
    product.supplierId = supplierId;
  }
  if (price !== undefined) product.price = Number(price);
  if (reorderLevel !== undefined) product.reorderLevel = Number(reorderLevel);
  if (typeof isActive === 'boolean') product.isActive = isActive;

  await product.save();
  const populated = await Product.findById(product._id).populate(POPULATE_PRODUCT);
  res.json({ success: true, data: populated });
});
