const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { escapeRegex, getPagination, paginated } = require('../utils/helpers');
const { matchCompanies, getStats } = require('../services/campaignService');

const EDITABLE = [
  'name', 'description', 'targetIndustry', 'targetLocation', 'targetSizes',
  'minIntentScore', 'goalConversions', 'startDate', 'endDate', 'status',
];

const loadOwned = async (user, id) => {
  const c = await Campaign.findById(id);
  if (!c) throw new ApiError(404, 'Campaign not found');
  if (user.role !== 'admin' && String(c.createdBy) !== String(user._id)) {
    throw new ApiError(403, 'Only the campaign creator or an admin can modify this campaign');
  }
  return c;
};

// GET /api/campaigns?search&status&page&limit
exports.getCampaigns = asyncHandler(async (req, res) => {
  const filter = { isArchived: req.query.archived === 'true' };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) filter.name = new RegExp(escapeRegex(req.query.search), 'i');
  const pg = getPagination(req.query);
  const [campaigns, total] = await Promise.all([
    Campaign.find(filter).populate('createdBy', 'name').sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    Campaign.countDocuments(filter),
  ]);
  const data = await Promise.all(
    campaigns.map(async (c) => ({ ...c.toObject(), stats: await getStats(c) }))
  );
  res.json(paginated(data, total, pg));
});

// GET /api/campaigns/:id  - details + performance + targeted companies
exports.getCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id).populate('createdBy', 'name');
  if (!campaign) throw new ApiError(404, 'Campaign not found');
  const accounts = await CampaignAccount.find({ campaign: campaign._id }).populate({
    path: 'company',
    select: 'name industry location size intentScore intentLevel status',
  });
  res.json({
    success: true,
    data: campaign,
    stats: await getStats(campaign),
    companies: accounts.filter((a) => a.company).map((a) => a.company),
  });
});

// POST /api/campaigns
exports.createCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.create({ ...pick(req.body, EDITABLE), createdBy: req.user._id });
  res.status(201).json({ success: true, data: campaign });
});

// PUT /api/campaigns/:id
exports.updateCampaign = asyncHandler(async (req, res) => {
  const campaign = await loadOwned(req.user, req.params.id);
  Object.assign(campaign, pick(req.body, EDITABLE));
  await campaign.save();
  res.json({ success: true, data: campaign });
});

// DELETE /api/campaigns/:id  - archive
exports.deleteCampaign = asyncHandler(async (req, res) => {
  const campaign = await loadOwned(req.user, req.params.id);
  campaign.isArchived = true;
  await campaign.save();
  res.json({ success: true, message: 'Campaign archived' });
});

// GET /api/campaigns/:id/matches - companies that match the target audience
exports.getMatches = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) throw new ApiError(404, 'Campaign not found');
  const [matches, selected] = await Promise.all([
    matchCompanies(campaign).select('name industry location size intentScore intentLevel'),
    CampaignAccount.find({ campaign: campaign._id }).distinct('company'),
  ]);
  const selectedSet = new Set(selected.map(String));
  res.json({
    success: true,
    data: matches.map((c) => ({ ...c.toObject(), selected: selectedSet.has(String(c._id)) })),
  });
});

// POST /api/campaigns/:id/accounts  body: { companyIds: [] } or { autoMatch: true }
exports.addAccounts = asyncHandler(async (req, res) => {
  const campaign = await loadOwned(req.user, req.params.id);
  let ids = [];
  if (req.body.autoMatch) ids = (await matchCompanies(campaign).select('_id')).map((c) => c._id);
  else if (Array.isArray(req.body.companyIds)) {
    ids = await Company.find({ _id: { $in: req.body.companyIds }, isArchived: false }).distinct('_id');
  } else throw new ApiError(400, 'Provide companyIds or autoMatch');

  if (ids.length) {
    await CampaignAccount.bulkWrite(
      ids.map((company) => ({
        updateOne: {
          filter: { campaign: campaign._id, company },
          update: { $setOnInsert: { campaign: campaign._id, company, addedBy: req.user._id } },
          upsert: true,
        },
      }))
    );
  }
  res.json({ success: true, added: ids.length, stats: await getStats(campaign) });
});

// DELETE /api/campaigns/:id/accounts/:companyId
exports.removeAccount = asyncHandler(async (req, res) => {
  const campaign = await loadOwned(req.user, req.params.id);
  await CampaignAccount.deleteOne({ campaign: campaign._id, company: req.params.companyId });
  res.json({ success: true, message: 'Company removed from campaign' });
});
