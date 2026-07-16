const jwt = require('jsonwebtoken');
const Employee = require('../models/Employee');

/**
 * Verify the JWT from the Authorization header and attach the
 * authenticated employee to req.user.
 */
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authenticated. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await Employee.findById(decoded.id);

    if (!user || user.isDeleted) {
      return res.status(401).json({ success: false, message: 'User no longer exists.' });
    }
    if (user.status === 'INACTIVE') {
      return res.status(403).json({ success: false, message: 'Account is inactive. Contact an administrator.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token. Please log in again.' });
  }
}

/**
 * Restrict a route to the given roles.
 * Usage: authorize('SUPER_ADMIN', 'HR_MANAGER')
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
}

module.exports = { protect, authorize };
