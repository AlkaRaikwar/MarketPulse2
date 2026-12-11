const mongoose = require('mongoose');
const { EVENT_TYPES } = require('../config/constants');

const activitySchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    visitorId: { type: String, trim: true },
    eventType: { type: String, enum: EVENT_TYPES, required: true },
    page: { type: String, trim: true },
    sessionId: { type: String, required: true, trim: true },
    // Client generated id: guarantees an event is never processed twice
    eventId: { type: String, required: true, trim: true, unique: true },
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

activitySchema.index({ company: 1, timestamp: -1 });
activitySchema.index({ company: 1, eventType: 1 });

module.exports = mongoose.model('Activity', activitySchema);
