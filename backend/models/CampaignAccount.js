const mongoose = require('mongoose');

const campaignAccountSchema = new mongoose.Schema(
  {
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

campaignAccountSchema.index({ campaign: 1, company: 1 }, { unique: true });
campaignAccountSchema.index({ company: 1 });

module.exports = mongoose.model('CampaignAccount', campaignAccountSchema);
