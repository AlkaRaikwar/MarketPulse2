const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// usage: validateObjectId('id') or validateObjectId('id', 'companyId')
module.exports = (...params) => (req, _res, next) => {
  for (const p of params) {
    if (!mongoose.isValidObjectId(req.params[p])) {
      return next(new ApiError(400, `Invalid ${p}`));
    }
  }
  next();
};
