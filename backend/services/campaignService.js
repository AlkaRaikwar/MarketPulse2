const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const CampaignAccount = require('../models/CampaignAccount');
const { escapeRegex } = require('../utils/helpers');

// Builds the Company filter from the campaign's target audience definition
const buildAudienceFilter = (c) => {
  const f = { isArchived: false };
  if (c.targetIndustry) f.industry = new RegExp(`^${escapeRegex(c.targetIndustry)}$`, 'i');
  if (c.targetLocation) f.location = new RegExp(escapeRegex(c.targetLocation), 'i');
  if (c.minIntentScore > 0) f.intentScore = { $gte: c.minIntentScore };
  if (c.targetSizes && c.targetSizes.length) f.size = { $in: c.targetSizes };
  return f;
};

const matchCompanies = (campaign) =>
  Company.find(buildAudienceFilter(campaign)).sort({ intentScore: -1 });

// Campaign analytics: companies, contacts, enquiries, converted leads, conversion rate
const getStats = async (campaign) => {
  const companyIds = await CampaignAccount.find({ campaign: campaign._id }).distinct('company');
  const [totalContacts, enquiries, totalLeads, convertedLeads] = await Promise.all([
    Contact.countDocuments({ company: { $in: companyIds } }),
    Activity.countDocuments({ company: { $in: companyIds }, eventType: 'contact_form_submission' }),
    Lead.countDocuments({ company: { $in: companyIds } }),
    Lead.countDocuments({ company: { $in: companyIds }, status: 'Converted' }),
  ]);
  return {
    totalCompanies: companyIds.length,
    totalContacts,
    enquiries,
    totalLeads,
    convertedLeads,
    conversionRate: totalLeads ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0,
  };
};

module.exports = { buildAudienceFilter, matchCompanies, getStats };

const Campaign = require('../models/Campaign');
const { notifyUsers, notifyRoles } = require('./notificationService');

// Notification: a campaign reached its conversion goal
const checkGoals = async (companyId) => {
  const campaignIds = await CampaignAccount.find({ company: companyId }).distinct('campaign');
  const campaigns = await Campaign.find({
    _id: { $in: campaignIds },
    isArchived: false,
    goalConversions: { $gt: 0 },
    goalNotified: false,
  });
  for (const c of campaigns) {
    const stats = await getStats(c);
    if (stats.convertedLeads >= c.goalConversions) {
      c.goalNotified = true;
      await c.save();
      const payload = {
        type: 'campaign_target',
        message: `Campaign "${c.name}" reached its target of ${c.goalConversions} converted leads.`,
        link: `/campaigns/${c._id}`,
      };
      await notifyUsers([c.createdBy], payload);
      await notifyRoles(['admin'], payload);
    }
  }
};

module.exports.checkGoals = checkGoals;
