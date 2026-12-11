const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads ?page & ?limit safely and returns mongoose-friendly values
const getPagination = (query, defaultLimit = 10) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const paginated = (data, total, { page, limit }) => ({
  success: true,
  data,
  pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
});

module.exports = { escapeRegex, getPagination, paginated };
