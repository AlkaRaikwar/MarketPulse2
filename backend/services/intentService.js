const Activity = require('../models/Activity');
const Company = require('../models/Company');
const { SCORE_RULES, MAX_SCORE, HIGH_INTENT_MIN, MEDIUM_INTENT_MIN } = require('../config/constants');
const { notifyUsers, notifyRoles } = require('./notificationService');

const classify = (score) => {
  if (score >= HIGH_INTENT_MIN) return 'High Intent';
  if (score >= MEDIUM_INTENT_MIN) return 'Medium Intent';
  return 'Low Intent';
};

/**
 * Buying intent scoring engine (Module 5).
 * Re-computes the score from the stored activities (single source of truth),
 * so it is always consistent and can never double count an event.
 * Score = sum of rule points, normalized to a maximum of 100.
 */
const recalculate = async (companyId) => {
  const company = await Company.findById(companyId);
  if (!company) return null;

  const grouped = await Activity.aggregate([
    { $match: { company: company._id } },
    { $group: { _id: '$eventType', count: { $sum: 1 } } },
  ]);

  const breakdown = grouped
    .filter((g) => SCORE_RULES[g._id] !== undefined)
    .map((g) => ({
      eventType: g._id,
      count: g.count,
      pointsPerEvent: SCORE_RULES[g._id],
      points: g.count * SCORE_RULES[g._id],
    }));

  const raw = breakdown.reduce((sum, b) => sum + b.points, 0);
  const score = Math.min(raw, MAX_SCORE);
  const level = classify(score);
  const wasHigh = company.intentLevel === 'High Intent';

  company.intentScore = score;
  company.intentLevel = level;
  company.intentBreakdown = breakdown;
  await company.save();

  // Notification: a high-intent company has been identified
  if (level === 'High Intent' && !wasHigh) {
    const payload = {
      type: 'high_intent',
      message: `${company.name} is now a High Intent account (score ${score}).`,
      link: `/companies/${company._id}`,
    };
    await notifyRoles(['admin', 'sales_manager'], payload);
    if (company.assignedTo) await notifyUsers([company.assignedTo], payload);
  }
  return company;
};

module.exports = { recalculate, classify };
