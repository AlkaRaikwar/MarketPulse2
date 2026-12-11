const mongoose = require('mongoose');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Campaign = require('../models/Campaign');
const asyncHandler = require('../utils/asyncHandler');
const { companyScope, leadScope, allowedCompanyIds } = require('../services/accessService');
const { getStats } = require('../services/campaignService');
const { HIGH_INTENT_MIN } = require('../config/constants');

// GET /api/analytics/dashboard
// All figures are computed from MongoDB (aggregation pipelines) and scoped to the user's role.
exports.getDashboard = asyncHandler(async (req, res) => {
  const user = req.user;
  const isRep = user.role === 'sales_rep';
  const canSeeCampaigns = user.role !== 'sales_rep';

  const compMatch = { ...companyScope(user), isArchived: false };
  const leadMatch = { ...leadScope(user) };
  const allowed = await allowedCompanyIds(user);
  const contactMatch = allowed ? { company: { $in: allowed } } : {};

  const since = new Date();
  since.setMonth(since.getMonth() - 11);
  since.setDate(1);
  since.setHours(0, 0, 0, 0);

  const [
    totalCompanies, totalContacts, totalLeads, highIntentCount, activeCampaigns, convertedLeads,
    pipelineAgg, leadsByStatus, companiesByIndustry, monthlyRaw, highIntentCompanies, repPerf,
  ] = await Promise.all([
    Company.countDocuments(compMatch),
    Contact.countDocuments(contactMatch),
    Lead.countDocuments(leadMatch),
    Company.countDocuments({ ...compMatch, intentScore: { $gte: HIGH_INTENT_MIN } }),
    canSeeCampaigns ? Campaign.countDocuments({ status: 'Active', isArchived: false }) : 0,
    Lead.countDocuments({ ...leadMatch, status: 'Converted' }),
    Lead.aggregate([
      { $match: { ...leadMatch, status: { $nin: ['Converted', 'Lost'] } } },
      { $group: { _id: null, total: { $sum: '$value' } } },
    ]),
    Lead.aggregate([
      { $match: leadMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Company.aggregate([
      { $match: compMatch },
      { $group: { _id: '$industry', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Lead.aggregate([
      { $match: { ...leadMatch, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Company.find({ ...compMatch, intentScore: { $gte: HIGH_INTENT_MIN } })
      .sort({ intentScore: -1 })
      .limit(10)
      .select('name intentScore industry location'),
    Lead.aggregate([
      { $match: { ...leadMatch, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          totalLeads: { $sum: 1 },
          converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
          pipelineValue: { $sum: { $cond: [{ $in: ['$status', ['Converted', 'Lost']] }, 0, '$value'] } },
        },
      },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 0, name: '$user.name', totalLeads: 1, converted: 1, pipelineValue: 1 } },
      { $sort: { converted: -1, totalLeads: -1 } },
      { $limit: 10 },
    ]),
  ]);

  // fill the last 12 months so the chart has no gaps
  const monthMap = Object.fromEntries(monthlyRaw.map((m) => [m._id, m.count]));
  const monthlyLeads = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(since.getFullYear(), since.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyLeads.push({ month: key, count: monthMap[key] || 0 });
  }

  let campaignPerformance = [];
  if (canSeeCampaigns) {
    const campaigns = await Campaign.find({ isArchived: false }).sort({ createdAt: -1 }).limit(8);
    campaignPerformance = await Promise.all(
      campaigns.map(async (c) => {
        const s = await getStats(c);
        return { name: c.name, companies: s.totalCompanies, enquiries: s.enquiries, converted: s.convertedLeads };
      })
    );
  }

  res.json({
    success: true,
    metrics: {
      totalCompanies,
      totalContacts,
      totalLeads,
      highIntentAccounts: highIntentCount,
      activeCampaigns,
      convertedLeads,
      conversionRate: totalLeads ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0,
      revenuePipeline: pipelineAgg[0]?.total || 0,
    },
    charts: {
      leadsByStatus: leadsByStatus.map((s) => ({ status: s._id, count: s.count })),
      companiesByIndustry: companiesByIndustry.map((c) => ({ industry: c._id, count: c.count })),
      monthlyLeads,
      campaignPerformance,
      highIntentCompanies: highIntentCompanies.map((c) => ({ id: c._id, name: c.name, score: c.intentScore })),
      repPerformance: repPerf,
    },
    scope: isRep ? 'own' : 'all',
  });
});
