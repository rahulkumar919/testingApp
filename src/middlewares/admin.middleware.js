'use strict';

const { error } = require('../utils/responseHelper');
const { ROLES } = require('../constants');

const adminMiddleware = (req, res, next) => {
  if (!req.user) {
    return error(res, 'Authentication required.', 401);
  }

  if (req.user.role !== ROLES.ADMIN && req.user.role !== ROLES.SUBADMIN) {
    return error(res, 'Access denied. Admin privileges required.', 403);
  }

  next();
};

const superAdminMiddleware = (req, res, next) => {
  if (!req.user) {
    return error(res, 'Authentication required.', 401);
  }

  if (req.user.role !== ROLES.ADMIN) {
    return error(res, 'Access denied. Super admin privileges required.', 403);
  }

  next();
};

module.exports = { adminMiddleware, superAdminMiddleware };
