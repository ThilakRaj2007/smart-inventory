const Supplier = require('../models/Supplier');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validateEmail, isValidObjectId } = require('../validators/requestValidators');

// GET /api/suppliers
exports.listSuppliers = asyncHandler(async (req, res) => {
  const { activeOnly, search } = req.query;
  const filter = {};
  if (activeOnly === 'true') filter.isActive = true;
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ supplierName: rx }, { email: rx }, { phone: rx }];
  }
  const suppliers = await Supplier.find(filter).sort({ supplierName: 1 });
  res.json({ success: true, data: suppliers });
});

// POST /api/suppliers
exports.createSupplier = asyncHandler(async (req, res) => {
  const { supplierName, email, phone, address = '' } = req.body;
  if (!supplierName || !String(supplierName).trim()) {
    throw new ApiError(400, 'Supplier name is required.');
  }
  validateEmail(email);
  if (!phone || !String(phone).trim()) {
    throw new ApiError(400, 'Supplier phone number is required.');
  }

  const supplier = await Supplier.create({
    supplierName: String(supplierName).trim(),
    email: String(email).toLowerCase().trim(),
    phone: String(phone).trim(),
    address: String(address).trim(),
  });
  res.status(201).json({ success: true, data: supplier });
});

// PATCH /api/suppliers/:id
exports.updateSupplier = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid supplier ID.');

  const supplier = await Supplier.findById(id);
  if (!supplier) throw new ApiError(404, 'Supplier not found.');

  const { supplierName, email, phone, address, isActive } = req.body;
  if (supplierName !== undefined) {
    if (!String(supplierName).trim()) throw new ApiError(400, 'Supplier name cannot be empty.');
    supplier.supplierName = String(supplierName).trim();
  }
  if (email !== undefined) {
    validateEmail(email);
    supplier.email = String(email).toLowerCase().trim();
  }
  if (phone !== undefined) {
    if (!String(phone).trim()) throw new ApiError(400, 'Phone number cannot be empty.');
    supplier.phone = String(phone).trim();
  }
  if (address !== undefined) {
    supplier.address = String(address).trim();
  }
  if (typeof isActive === 'boolean') {
    supplier.isActive = isActive;
  }

  await supplier.save();
  res.json({ success: true, data: supplier });
});
