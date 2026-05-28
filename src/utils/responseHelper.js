'use strict';

/**
 * Send a success response
 */
const success = (res, message, data = null, statusCode = 200, pagination = null) => {
  const response = { success: true, message };
  if (data !== null) response.data = data;
  if (pagination) response.pagination = pagination;
  return res.status(statusCode).json(response);
};

/**
 * Send an error response
 */
const error = (res, message, statusCode = 400, errors = null) => {
  const response = { success: false, message };
  if (errors) response.errors = errors;
  return res.status(statusCode).json(response);
};

/**
 * Build pagination object
 */
const paginate = (total, page, limit) => ({
  total,
  page: parseInt(page),
  limit: parseInt(limit),
  totalPages: Math.ceil(total / limit),
  hasNext: page * limit < total,
  hasPrev: page > 1,
});

/**
 * Convert paise to rupees
 */
const paiseToRupees = (paise) => (paise / 100).toFixed(2);

/**
 * Convert rupees to paise
 */
const rupeesToPaise = (rupees) => Math.round(parseFloat(rupees) * 100);

/**
 * Get today's date string YYYY-MM-DD
 */
const getTodayDate = () => {
  return new Date().toISOString().split('T')[0];
};

/**
 * Format date to YYYY-MM-DD
 */
const formatDate = (date) => {
  return new Date(date).toISOString().split('T')[0];
};

module.exports = { success, error, paginate, paiseToRupees, rupeesToPaise, getTodayDate, formatDate };
