const mongoose = require('mongoose');
const { LEAD_STATUS } = require('../config/constants');

const leadSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Lead title is required'], trim: true, maxlength: 150 },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: [true, 'Company is required'] },
    contact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', default: null },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: LEAD_STATUS, default: 'New' },
    value: { type: Number, min: [0, 'Value cannot be negative'], default: 0 }, // estimated deal value
    source: { type: String, enum: ['Manual', 'Website'], default: 'Manual' },
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', default: null },
    notes: [
      {
        text: { type: String, required: true, trim: true },
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    followUpDate: { type: Date, default: null },
    convertedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

leadSchema.index({ status: 1 });
leadSchema.index({ assignedTo: 1, status: 1 });
leadSchema.index({ company: 1 });
leadSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Lead', leadSchema);
