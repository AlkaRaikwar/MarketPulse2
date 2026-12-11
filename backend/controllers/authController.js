const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { signToken } = require('../utils/token');

const sendAuth = (res, user, status = 200) =>
  res.status(status).json({ success: true, token: signToken(user._id), user });

// POST /api/auth/register  - public. First user becomes admin; everyone else is a sales_rep
// (an admin can change roles later from User Management)
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) throw new ApiError(400, 'Name, email and password are required');
  const isFirst = (await User.countDocuments()) === 0;
  const user = await User.create({ name, email, password, role: isFirst ? 'admin' : 'sales_rep' });
  sendAuth(res, user, 201);
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'Email and password are required');
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new ApiError(401, 'Invalid email or password');
  if (!user.isActive) throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  sendAuth(res, user);
});

// POST /api/auth/logout  - JWT is stateless; the client discards the token
exports.logout = (_req, res) => res.json({ success: true, message: 'Logged out successfully' });

exports.me = (req, res) => res.json({ success: true, user: req.user });

// PUT /api/auth/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  Object.assign(req.user, pick(req.body, ['name', 'phone']));
  if (req.body.email) req.user.email = req.body.email;
  await req.user.save();
  res.json({ success: true, user: req.user });
});

// PUT /api/auth/password
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) throw new ApiError(400, 'Current and new password are required');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated successfully' });
});
