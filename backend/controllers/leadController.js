const Lead = require('../models/Lead');
const Task = require('../models/Task');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { LEAD_STATUS } = require('../config/constants');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');
const { leadScope, isManagerLevel, assertCompanyAccess } = require('../services/accessService');
const { notifyUser, notifyUsers, notifyRoles } = require('../services/notificationService');
const { checkGoals } = require('../services/campaignService');

const EDITABLE = ['title', 'company', 'contact', 'assignedTo', 'status', 'value', 'followUpDate'];
const populate = [
  { path: 'company', select: 'name industry intentScore' },
  { path: 'contact', select: 'firstName lastName email' },
  { path: 'assignedTo', select: 'name email' },
];

const assertLeadAccess = async (user, id) => {
  const lead = await Lead.findById(id);
  if (!lead) throw new ApiError(404, 'Lead not found');
  if (user.role === 'sales_rep' && String(lead.assignedTo) !== String(user._id)) {
    throw new ApiError(403, 'This lead is not assigned to you');
  }
  return lead;
};

// Schedules a follow-up task automatically when a follow-up date is set on a lead
const syncFollowUpTask = async (lead, actor) => {
  const open = await Task.findOne({ lead: lead._id, autoFollowUp: true, status: { $ne: 'Completed' } });
  if (!lead.followUpDate) {
    if (open) await open.deleteOne();
    return;
  }
  const assignee = lead.assignedTo || actor._id;
  if (open) {
    open.dueDate = lead.followUpDate;
    open.assignedTo = assignee;
    open.reminderSent = false;
    if (open.status === 'Overdue') open.status = 'Pending';
    await open.save();
  } else {
    await Task.create({
      title: `Follow up: ${lead.title}`,
      assignedTo: assignee,
      createdBy: actor._id,
      company: lead.company,
      lead: lead._id,
      dueDate: lead.followUpDate,
      autoFollowUp: true,
    });
  }
};

// GET /api/leads?status&company&assignedTo&search&page&limit
exports.getLeads = asyncHandler(async (req, res) => {
  const filter = { ...leadScope(req.user) };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.company) filter.company = req.query.company;
  if (req.query.assignedTo && isManagerLevel(req.user)) filter.assignedTo = req.query.assignedTo;
  if (req.query.search) filter.title = new RegExp(escapeRegex(req.query.search), 'i');
  const pg = getPagination(req.query);
  const [data, total] = await Promise.all([
    Lead.find(filter).populate(populate).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    Lead.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// GET /api/leads/:id
exports.getLead = asyncHandler(async (req, res) => {
  await assertLeadAccess(req.user, req.params.id);
  const lead = await Lead.findById(req.params.id).populate(populate).populate('notes.author', 'name');
  res.json({ success: true, data: lead });
});

// POST /api/leads
exports.createLead = asyncHandler(async (req, res) => {
  const body = pick(req.body, EDITABLE);
  if (!body.company) throw new ApiError(400, 'Company is required');
  await assertCompanyAccess(req.user, body.company);
  if (body.contact) {
    const contact = await Contact.findById(body.contact);
    if (!contact || String(contact.company) !== String(body.company)) throw new ApiError(400, 'Contact does not belong to the selected company');
  } else delete body.contact;

  // Sales reps can only create leads for themselves
  if (req.user.role === 'sales_rep') body.assignedTo = req.user._id;
  if (!body.assignedTo) delete body.assignedTo;
  if (!body.followUpDate) delete body.followUpDate;
  if (body.status === 'Converted') body.convertedAt = new Date();

  const lead = await Lead.create({ ...body, source: 'Manual', createdBy: req.user._id });
  if (lead.assignedTo && String(lead.assignedTo) !== String(req.user._id)) {
    await notifyUser(lead.assignedTo, { type: 'lead_assigned', message: `New lead assigned to you: ${lead.title}`, link: '/leads' });
  }
  await syncFollowUpTask(lead, req.user);
  res.status(201).json({ success: true, data: await lead.populate(populate) });
});

// PUT /api/leads/:id
exports.updateLead = asyncHandler(async (req, res) => {
  const lead = await assertLeadAccess(req.user, req.params.id);
  const body = pick(req.body, EDITABLE);
  if (req.user.role === 'sales_rep') delete body.assignedTo; // reps cannot reassign
  if (body.status && !LEAD_STATUS.includes(body.status)) throw new ApiError(400, 'Invalid lead status');
  if (body.assignedTo) {
    const u = await User.findById(body.assignedTo);
    if (!u) throw new ApiError(400, 'Assigned user not found');
  }
  if (body.contact === '') body.contact = null;
  if (body.assignedTo === '') body.assignedTo = null;
  if (body.followUpDate === '') body.followUpDate = null;

  const prevStatus = lead.status;
  const prevAssignee = String(lead.assignedTo || '');
  Object.assign(lead, body);
  if (lead.status === 'Converted' && prevStatus !== 'Converted') lead.convertedAt = new Date();
  if (lead.status !== 'Converted') lead.convertedAt = null;
  await lead.save();

  if (lead.assignedTo && String(lead.assignedTo) !== prevAssignee && String(lead.assignedTo) !== String(req.user._id)) {
    await notifyUser(lead.assignedTo, { type: 'lead_assigned', message: `Lead assigned to you: ${lead.title}`, link: '/leads' });
  }
  if (lead.status !== prevStatus) {
    const payload = {
      type: 'lead_status',
      message: `Lead "${lead.title}" moved from ${prevStatus} to ${lead.status}.`,
      link: '/leads',
    };
    await notifyUsers([lead.assignedTo], payload, req.user._id);
    await notifyRoles(['admin', 'sales_manager'], payload, req.user._id);
    if (lead.status === 'Converted') {
      await Company.updateOne({ _id: lead.company, status: 'Prospect' }, { status: 'Customer' });
      await checkGoals(lead.company);
    }
  }
  await syncFollowUpTask(lead, req.user);
  res.json({ success: true, data: await lead.populate(populate) });
});

// POST /api/leads/:id/notes
exports.addNote = asyncHandler(async (req, res) => {
  const lead = await assertLeadAccess(req.user, req.params.id);
  if (!req.body.text || !String(req.body.text).trim()) throw new ApiError(400, 'Note text is required');
  lead.notes.push({ text: req.body.text, author: req.user._id });
  await lead.save();
  await lead.populate('notes.author', 'name');
  res.status(201).json({ success: true, data: lead.notes });
});

// DELETE /api/leads/:id
exports.deleteLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) throw new ApiError(404, 'Lead not found');
  await Task.deleteMany({ lead: lead._id, autoFollowUp: true });
  await lead.deleteOne();
  res.json({ success: true, message: 'Lead deleted' });
});
