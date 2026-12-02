const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validateEmail, validateRole, isValidObjectId } = require('../validators/requestValidators');

// GET /api/users
exports.listUsers = asyncHandler(async (req, res) => {
  const { role, search, isActive } = req.query;
  const filter = {};
  if (role) {
    validateRole(role);
    filter.role = role;
  }
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true';
  }
  if (search && search.trim()) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data: users });
});

// POST /api/users  (Admin creates users and assigns roles)
exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'viewer' } = req.body;
  if (!name || !String(name).trim()) throw new ApiError(400, 'Name is required.');
  validateEmail(email);
  if (!password || String(password).length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters.');
  }
  validateRole(role);

  const normalizedEmail = String(email).toLowerCase().trim();
  if (await User.findOne({ email: normalizedEmail })) {
    throw new ApiError(409, 'A user with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    isActive: true,
  });

  res.status(201).json({ success: true, data: user });
});

// PATCH /api/users/:id  (Admin updates name, role, isActive, or resets password)
exports.updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid user ID.');

  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'User not found.');

  const { name, role, isActive, password } = req.body;

  if (String(user._id) === String(req.user._id)) {
    if (isActive === false) throw new ApiError(400, 'You cannot deactivate your own account.');
    if (role && role !== req.user.role) throw new ApiError(400, 'You cannot change your own role.');
  }

  if (name !== undefined) {
    if (!String(name).trim()) throw new ApiError(400, 'Name cannot be empty.');
    user.name = String(name).trim();
  }
  if (role !== undefined) {
    validateRole(role);
    user.role = role;
  }
  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
  }
  if (password !== undefined && password !== '') {
    if (String(password).length < 6) throw new ApiError(400, 'Password must be at least 6 characters.');
    user.passwordHash = await bcrypt.hash(String(password), 10);
  }

  await user.save();
  res.json({ success: true, data: user });
});
