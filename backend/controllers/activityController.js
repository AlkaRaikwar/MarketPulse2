const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Campaign = require('../models/Campaign');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { EVENT_TYPES } = require('../config/constants');
const { getPagination, paginated } = require('../utils/helpers');
const { assertCompanyAccess } = require('../services/accessService');
const { recalculate } = require('../services/intentService');
const { notifyUser, notifyRoles } = require('../services/notificationService');

// GET /api/activities?company&eventType&page&limit   (authenticated)
exports.getActivities = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.company) {
    if (!mongoose.isValidObjectId(req.query.company)) throw new ApiError(400, 'Invalid company');
    await assertCompanyAccess(req.user, req.query.company);
    filter.company = req.query.company;
  } else if (req.user.role === 'sales_rep') {
    const ids = await Company.find({ assignedTo: req.user._id }).distinct('_id');
    filter.company = { $in: ids };
  }
  if (req.query.eventType) filter.eventType = req.query.eventType;
  const pg = getPagination(req.query, 20);
  const [data, total] = await Promise.all([
    Activity.find(filter).populate('company', 'name').sort({ timestamp: -1 }).skip(pg.skip).limit(pg.limit),
    Activity.countDocuments(filter),
  ]);
  res.json(paginated(data, total, pg));
});

// Contact form enquiry: save contact (if new) and optionally create a lead
const handleEnquiry = async (company, activity, campaignId) => {
  const m = activity.metadata || {};
  let contact = null;
  if (m.email) {
    const email = String(m.email).toLowerCase().trim();
    contact = await Contact.findOne({ company: company._id, email });
    if (!contact && /^\S+@\S+\.\S+$/.test(email)) {
      const [first, ...rest] = String(m.name || 'Website Visitor').trim().split(/\s+/);
      contact = await Contact.create({
        firstName: first,
        lastName: rest.join(' ') || '-',
        email,
        phone: m.phone,
        company: company._id,
      });
    }
  }
  const lead = await Lead.create({
    title: `Website enquiry - ${company.name}`,
    company: company._id,
    contact: contact ? contact._id : null,
    assignedTo: company.assignedTo || null,
    source: 'Website',
    campaign: campaignId || null,
    notes: m.message ? [{ text: String(m.message).slice(0, 1000) }] : [],
  });
  const payload = { type: 'lead_assigned', message: `New website enquiry from ${company.name}.`, link: '/leads' };
  if (lead.assignedTo) await notifyUser(lead.assignedTo, payload);
  else await notifyRoles(['admin', 'sales_manager'], payload);
  return lead;
};

// POST /api/activities  - PUBLIC tracking endpoint used by the demonstration website
exports.recordActivity = asyncHandler(async (req, res) => {
  const { companyId, eventType, page, sessionId, eventId, visitorId, campaignId, metadata } = req.body;

  if (!mongoose.isValidObjectId(companyId)) throw new ApiError(400, 'A valid companyId is required');
  if (!EVENT_TYPES.includes(eventType)) throw new ApiError(400, `eventType must be one of: ${EVENT_TYPES.join(', ')}`);
  if (!sessionId || !eventId) throw new ApiError(400, 'sessionId and eventId are required');

  const company = await Company.findOne({ _id: companyId, isArchived: false });
  if (!company) throw new ApiError(404, 'Company not found');

  // Duplicate protection: the same eventId is never processed twice
  if (await Activity.exists({ eventId })) {
    return res.json({ success: true, duplicate: true, intentScore: company.intentScore, intentLevel: company.intentLevel });
  }

  let campaign = null;
  if (mongoose.isValidObjectId(campaignId) && (await Campaign.exists({ _id: campaignId }))) campaign = campaignId;

  let activity;
  try {
    activity = await Activity.create({
      company: company._id,
      eventType,
      page,
      sessionId,
      eventId,
      visitorId,
      campaign,
      metadata: typeof metadata === 'object' && metadata ? metadata : {},
      timestamp: new Date(),
    });
  } catch (e) {
    if (e.code === 11000) return res.json({ success: true, duplicate: true });
    throw e;
  }

  if (eventType === 'contact_form_submission') await handleEnquiry(company, activity, campaign);
  const updated = await recalculate(company._id);

  res.status(201).json({
    success: true,
    duplicate: false,
    intentScore: updated.intentScore,
    intentLevel: updated.intentLevel,
  });
});

// GET /api/public/demo-companies - simulated company identities for the demo website
exports.demoCompanies = asyncHandler(async (_req, res) => {
  const companies = await Company.find({ isArchived: false }).select('name').sort({ name: 1 }).limit(200);
  res.json({ success: true, data: companies });
});
