const Task = require('../models/Task');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { TASK_STATUS } = require('../config/constants');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');
const { isManagerLevel } = require('../services/accessService');
const { refreshOverdue } = require('../services/taskService');
const { notifyUser } = require('../services/notificationService');

const EDITABLE = ['title', 'description', 'assignedTo', 'company', 'lead', 'dueDate', 'status'];
const populate = [
  { path: 'assignedTo', select: 'name' },
  { path: 'company', select: 'name' },
  { path: 'lead', select: 'title' },
];

const scope = (user) => (isManagerLevel(user) ? {} : { $or: [{ assignedTo: user._id }, { createdBy: user._id }] });

const loadAllowed = async (user, id) => {
  const task = await Task.findOne({ _id: id, ...scope(user) });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
};

// GET /api/tasks?status&assignedTo&search&page&limit
exports.getTasks = asyncHandler(async (req, res) => {
  await refreshOverdue();
  const filter = { ...scope(req.user) };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.assignedTo && isManagerLevel(req.user)) filter.assignedTo = req.query.assignedTo;
  if (req.query.company) filter.company = req.query.company;
  if (req.query.search) filter.title = new RegExp(escapeRegex(req.query.search), 'i');
  const pg = getPagination(req.query);
  const [data, total] = await Promise.all([
    Task.find(filter).populate(populate).sort({ dueDate: 1 }).skip(pg.skip).limit(pg.limit),
    Task.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// POST /api/tasks
exports.createTask = asyncHandler(async (req, res) => {
  const body = pick(req.body, EDITABLE);
  if (!body.company) delete body.company;
  if (!body.lead) delete body.lead;
  if (req.user.role === 'sales_rep' || !body.assignedTo) body.assignedTo = req.user._id;
  else if (!(await User.exists({ _id: body.assignedTo, isActive: true }))) throw new ApiError(400, 'Assigned user not found');
  if (body.status && !TASK_STATUS.includes(body.status)) throw new ApiError(400, 'Invalid task status');
  const task = await Task.create({ ...body, createdBy: req.user._id });
  if (String(task.assignedTo) !== String(req.user._id)) {
    await notifyUser(task.assignedTo, { type: 'info', message: `New task assigned to you: ${task.title}`, link: '/tasks' });
  }
  res.status(201).json({ success: true, data: await task.populate(populate) });
});

// PUT /api/tasks/:id
exports.updateTask = asyncHandler(async (req, res) => {
  const task = await loadAllowed(req.user, req.params.id);
  const body = pick(req.body, EDITABLE);
  if (req.user.role === 'sales_rep') delete body.assignedTo;
  if (!body.company) delete body.company;
  if (!body.lead) delete body.lead;
  if (body.status && !TASK_STATUS.includes(body.status)) throw new ApiError(400, 'Invalid task status');
  if (body.dueDate && String(new Date(body.dueDate)) !== String(task.dueDate)) task.reminderSent = false;
  Object.assign(task, body);
  if (task.status === 'Completed' && !task.completedAt) task.completedAt = new Date();
  if (task.status !== 'Completed') task.completedAt = null;
  await task.save();
  res.json({ success: true, data: await task.populate(populate) });
});

// PUT /api/tasks/:id/complete
exports.completeTask = asyncHandler(async (req, res) => {
  const task = await loadAllowed(req.user, req.params.id);
  task.status = 'Completed';
  task.completedAt = new Date();
  await task.save();
  res.json({ success: true, data: await task.populate(populate) });
});

// DELETE /api/tasks/:id
exports.deleteTask = asyncHandler(async (req, res) => {
  const task = await loadAllowed(req.user, req.params.id);
  await task.deleteOne();
  res.json({ success: true, message: 'Task deleted' });
});
