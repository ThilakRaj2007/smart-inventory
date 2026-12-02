const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidObjectId } = require('../validators/requestValidators');

// GET /api/categories
exports.listCategories = asyncHandler(async (req, res) => {
  const { activeOnly } = req.query;
  const filter = activeOnly === 'true' ? { isActive: true } : {};
  const categories = await Category.find(filter).sort({ categoryName: 1 });
  res.json({ success: true, data: categories });
});

// POST /api/categories
exports.createCategory = asyncHandler(async (req, res) => {
  const { categoryName, description = '' } = req.body;
  if (!categoryName || !String(categoryName).trim()) {
    throw new ApiError(400, 'Category name is required.');
  }

  const category = await Category.create({
    categoryName: String(categoryName).trim(),
    description: String(description).trim(),
  });
  res.status(201).json({ success: true, data: category });
});

// PATCH /api/categories/:id
exports.updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid category ID.');

  const category = await Category.findById(id);
  if (!category) throw new ApiError(404, 'Category not found.');

  const { categoryName, description, isActive } = req.body;
  if (categoryName !== undefined) {
    if (!String(categoryName).trim()) throw new ApiError(400, 'Category name cannot be empty.');
    category.categoryName = String(categoryName).trim();
  }
  if (description !== undefined) {
    category.description = String(description).trim();
  }
  if (typeof isActive === 'boolean') {
    if (!isActive) {
      const activeProducts = await Product.countDocuments({ categoryId: id, isActive: true });
      if (activeProducts > 0) {
        throw new ApiError(400, `Cannot deactivate category while ${activeProducts} active product(s) use it.`);
      }
    }
    category.isActive = isActive;
  }

  await category.save();
  res.json({ success: true, data: category });
});
