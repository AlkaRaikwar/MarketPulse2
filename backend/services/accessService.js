// Role based DATA scoping helpers (what a user is allowed to see)
const Company = require('../models/Company');

const isManagerLevel = (user) => ['admin', 'sales_manager'].includes(user.role);

// Sales reps only see companies assigned to them
const companyScope = (user) => (user.role === 'sales_rep' ? { assignedTo: user._id } : {});

// Sales reps only see leads assigned to them
const leadScope = (user) => (user.role === 'sales_rep' ? { assignedTo: user._id } : {});

// IDs of companies a user is allowed to access (null = all)
const allowedCompanyIds = async (user) => {
  if (user.role !== 'sales_rep') return null;
  const ids = await Company.find({ assignedTo: user._id }).distinct('_id');
  return ids;
};

module.exports = { isManagerLevel, companyScope, leadScope, allowedCompanyIds };

const ApiError = require('../utils/ApiError');

// Loads a company and makes sure the current user may access it
const assertCompanyAccess = async (user, companyId) => {
  const company = await Company.findById(companyId);
  if (!company) throw new ApiError(404, 'Company not found');
  if (user.role === 'sales_rep' && String(company.assignedTo) !== String(user._id)) {
    throw new ApiError(403, 'This company is not assigned to you');
  }
  return company;
};

module.exports.assertCompanyAccess = assertCompanyAccess;
