const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { ROLES } = require('../config/constants');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');

// GET /api/users  (admin: full list; sales_manager: only active sales staff for assignment)
exports.getUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role !== 'admin') {
    filter.isActive = true;
    filter.role = { $in: ['sales_rep', 'sales_manager'] };
  } else {
    if (req.query.role) filter.role = req.query.role;
  }
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  if (req.query.all === 'true') {
    const users = await User.find(filter).sort({ name: 1 }).limit(500);
    return res.json({ success: true, data: users });
  }
  const pg = getPagination(req.query);
  const [data, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    User.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// POST /api/users  (admin)
exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) throw new ApiError(400, 'Name, email and password are required');
  if (role && !ROLES.includes(role)) throw new ApiError(400, 'Invalid role');
  const user = await User.create({ name, email, password, role, phone: req.body.phone });
  res.status(201).json({ success: true, data: user });
});

// PUT /api/users/:id  (admin) - update details, role, active flag, optional password reset
exports.updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (req.body.role && !ROLES.includes(req.body.role)) throw new ApiError(400, 'Invalid role');
  if (String(user._id) === String(req.user._id) && (req.body.role !== undefined && req.body.role !== 'admin' || req.body.isActive === false)) {
    throw new ApiError(400, 'You cannot demote or deactivate your own account');
  }
  Object.assign(user, pick(req.body, ['name', 'email', 'phone', 'role', 'isActive']));
  if (req.body.password) user.password = req.body.password;
  await user.save();
  res.json({ success: true, data: user });
});

// DELETE /api/users/:id  (admin)
exports.deleteUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot delete your own account');
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, message: 'User deleted' });
});
