const jwt = require('jsonwebtoken');
const Employee = require('../models/Employee');

function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await Employee.findOne({ email, isDeleted: false }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (user.status === 'INACTIVE') {
      return res.status(403).json({ success: false, message: 'Account is inactive. Contact an administrator.' });
    }

    const token = signToken(user._id);
    res.json({ success: true, message: 'Logged in successfully', data: { token, user } });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout — JWTs are stateless; the client discards the token.
async function logout(req, res) {
  res.json({ success: true, message: 'Logged out successfully' });
}

// GET /api/auth/me
async function me(req, res) {
  const user = await Employee.findById(req.user._id).populate('reportingManager', 'name email designation employeeId');
  res.json({ success: true, data: { user } });
}

module.exports = { login, logout, me };
