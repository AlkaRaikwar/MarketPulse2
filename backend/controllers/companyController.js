const Company = require('../models/Company');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');
const { companyScope, assertCompanyAccess } = require('../services/accessService');
const { notifyUser } = require('../services/notificationService');

const EDITABLE = ['name', 'website', 'industry', 'location', 'employeeCount', 'annualRevenue', 'size', 'status', 'assignedTo'];
const SORTABLE = ['intentScore', 'annualRevenue', 'name', 'createdAt', 'employeeCount'];

const sizeFromEmployees = (n) => (n >= 250 ? 'Large' : n >= 50 ? 'Medium' : 'Small');

// GET /api/companies?search&industry&location&size&status&sortBy&order&page&limit
exports.getCompanies = asyncHandler(async (req, res) => {
  const { search, industry, location, size, status, intentLevel, sortBy = 'createdAt', order = 'desc' } = req.query;
  const filter = { ...companyScope(req.user), isArchived: req.query.archived === 'true' };

  if (search) filter.name = new RegExp(escapeRegex(search), 'i');
  if (industry) filter.industry = new RegExp(`^${escapeRegex(industry)}$`, 'i');
  if (location) filter.location = new RegExp(escapeRegex(location), 'i');
  if (size) filter.size = size;
  if (status) filter.status = status;
  if (intentLevel) filter.intentLevel = intentLevel;

  const sortField = SORTABLE.includes(sortBy) ? sortBy : 'createdAt';
  const sort = { [sortField]: order === 'asc' ? 1 : -1, _id: 1 };
  const pg = getPagination(req.query);

  const [data, total] = await Promise.all([
    Company.find(filter).populate('assignedTo', 'name email').sort(sort).skip(pg.skip).limit(pg.limit),
    Company.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// GET /api/companies/options  - values for filter dropdowns and company pickers
exports.getOptions = asyncHandler(async (req, res) => {
  const scope = { ...companyScope(req.user), isArchived: false };
  const [industries, locations, list] = await Promise.all([
    Company.distinct('industry', scope),
    Company.distinct('location', scope),
    Company.find(scope).select('name').sort({ name: 1 }).limit(1000),
  ]);
  res.json({ success: true, industries: industries.sort(), locations: locations.sort(), companies: list });
});

// GET /api/companies/:id
exports.getCompany = asyncHandler(async (req, res) => {
  await assertCompanyAccess(req.user, req.params.id);
  const company = await Company.findById(req.params.id).populate('assignedTo', 'name email');
  res.json({ success: true, data: company });
});

// POST /api/companies
exports.createCompany = asyncHandler(async (req, res) => {
  const body = pick(req.body, EDITABLE);
  if (!body.size) body.size = sizeFromEmployees(Number(body.employeeCount) || 0);
  if (!body.assignedTo) delete body.assignedTo;
  const company = await Company.create({ ...body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: company });
});

// PUT /api/companies/:id   (intent score can NOT be edited manually)
exports.updateCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  const body = pick(req.body, EDITABLE);
  if (body.assignedTo === '') body.assignedTo = null;
  const prevAssignee = String(company.assignedTo || '');
  Object.assign(company, body);
  await company.save();
  if (company.assignedTo && String(company.assignedTo) !== prevAssignee && String(company.assignedTo) !== String(req.user._id)) {
    await notifyUser(company.assignedTo, {
      type: 'info',
      message: `Company "${company.name}" has been assigned to you.`,
      link: `/companies/${company._id}`,
    });
  }
  res.json({ success: true, data: company });
});

// DELETE /api/companies/:id  - archives (soft delete) so related history is preserved
exports.deleteCompany = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new ApiError(404, 'Company not found');
  company.isArchived = true;
  await company.save();
  res.json({ success: true, message: 'Company archived' });
});

// PUT /api/companies/:id/restore
exports.restoreCompany = asyncHandler(async (req, res) => {
  const company = await Company.findByIdAndUpdate(req.params.id, { isArchived: false }, { new: true });
  if (!company) throw new ApiError(404, 'Company not found');
  res.json({ success: true, data: company });
});
