const mongoose = require('mongoose');
const { COMPANY_STATUS, COMPANY_SIZE } = require('../config/constants');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Company name is required'], trim: true, maxlength: 120 },
    website: { type: String, trim: true },
    industry: { type: String, required: [true, 'Industry is required'], trim: true },
    location: { type: String, required: [true, 'Location is required'], trim: true },
    employeeCount: { type: Number, min: [0, 'Employee count cannot be negative'], default: 0 },
    annualRevenue: { type: Number, min: [0, 'Annual revenue cannot be negative'], default: 0 },
    size: { type: String, enum: COMPANY_SIZE, default: 'Small' },
    status: { type: String, enum: COMPANY_STATUS, default: 'Prospect' },
    // Intent score fields are written ONLY by the backend scoring engine
    intentScore: { type: Number, min: 0, max: 100, default: 0 },
    intentLevel: { type: String, enum: ['Low Intent', 'Medium Intent', 'High Intent'], default: 'Low Intent' },
    intentBreakdown: [
      {
        _id: false,
        eventType: String,
        count: Number,
        pointsPerEvent: Number,
        points: Number,
      },
    ],
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

companySchema.index({ name: 1 });
companySchema.index({ industry: 1, location: 1, size: 1, status: 1 });
companySchema.index({ intentScore: -1 });
companySchema.index({ annualRevenue: -1 });
companySchema.index({ assignedTo: 1 });

module.exports = mongoose.model('Company', companySchema);
