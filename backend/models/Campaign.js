const mongoose = require('mongoose');
const { CAMPAIGN_STATUS, COMPANY_SIZE } = require('../config/constants');

const campaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Campaign name is required'], trim: true, maxlength: 120 },
    description: { type: String, trim: true },
    targetIndustry: { type: String, trim: true },
    targetLocation: { type: String, trim: true },
    targetSizes: [{ type: String, enum: COMPANY_SIZE }],
    minIntentScore: { type: Number, min: 0, max: 100, default: 0 },
    goalConversions: { type: Number, min: 0, default: 0 }, // 0 = no goal
    goalNotified: { type: Boolean, default: false },
    startDate: { type: Date },
    endDate: { type: Date },
    status: { type: String, enum: CAMPAIGN_STATUS, default: 'Draft' },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

campaignSchema.pre('validate', function (next) {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date cannot be before start date');
  }
  next();
});

campaignSchema.index({ status: 1, isArchived: 1 });
campaignSchema.index({ createdBy: 1 });

module.exports = mongoose.model('Campaign', campaignSchema);
