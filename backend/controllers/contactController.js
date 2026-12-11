const Contact = require('../models/Contact');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');
const { allowedCompanyIds, assertCompanyAccess } = require('../services/accessService');

const EDITABLE = ['firstName', 'lastName', 'email', 'phone', 'designation', 'company'];

// GET /api/contacts?search&company&page&limit
exports.getContacts = asyncHandler(async (req, res) => {
  const filter = {};
  const allowed = await allowedCompanyIds(req.user);
  if (allowed) filter.company = { $in: allowed };
  if (req.query.company) {
    if (allowed && !allowed.some((id) => String(id) === req.query.company)) throw new ApiError(403, 'This company is not assigned to you');
    filter.company = req.query.company;
  }
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { designation: rx }];
  }
  const pg = getPagination(req.query);
  const [data, total] = await Promise.all([
    Contact.find(filter).populate('company', 'name').sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    Contact.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// POST /api/contacts
exports.createContact = asyncHandler(async (req, res) => {
  const body = pick(req.body, EDITABLE);
  if (!body.company) throw new ApiError(400, 'Company is required');
  await assertCompanyAccess(req.user, body.company);
  const contact = await Contact.create({ ...body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: contact });
});

// PUT /api/contacts/:id
exports.updateContact = asyncHandler(async (req, res) => {
  const contact = await Contact.findById(req.params.id);
  if (!contact) throw new ApiError(404, 'Contact not found');
  await assertCompanyAccess(req.user, contact.company);
  const body = pick(req.body, EDITABLE);
  if (body.company && String(body.company) !== String(contact.company)) await assertCompanyAccess(req.user, body.company);
  Object.assign(contact, body);
  await contact.save();
  res.json({ success: true, data: contact });
});

// DELETE /api/contacts/:id
exports.deleteContact = asyncHandler(async (req, res) => {
  const contact = await Contact.findById(req.params.id);
  if (!contact) throw new ApiError(404, 'Contact not found');
  await assertCompanyAccess(req.user, contact.company);
  await contact.deleteOne();
  res.json({ success: true, message: 'Contact deleted' });
});
