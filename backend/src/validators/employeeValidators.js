const { body } = require('express-validator');
const { ROLES, STATUSES } = require('../models/Employee');

const emailRule = body('email')
  .trim()
  .isEmail()
  .withMessage('Please provide a valid email')
  .normalizeEmail();

const phoneRule = body('phone')
  .trim()
  .matches(/^\+?[0-9]{10,15}$/)
  .withMessage('Phone must be 10-15 digits (optionally starting with +)');

const salaryRule = body('salary')
  .isFloat({ min: 0 })
  .withMessage('Salary must be a non-negative number');

const loginRules = [
  emailRule,
  body('password').notEmpty().withMessage('Password is required'),
];

const createEmployeeRules = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  emailRule,
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  phoneRule,
  body('department').trim().notEmpty().withMessage('Department is required'),
  body('designation').trim().notEmpty().withMessage('Designation is required'),
  salaryRule,
  body('joiningDate').isISO8601().withMessage('Joining date must be a valid date'),
  body('status').optional().isIn(STATUSES).withMessage('Status must be ACTIVE or INACTIVE'),
  body('role').optional().isIn(ROLES).withMessage('Invalid role'),
  body('reportingManager').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid manager id'),
  body('profileImage').optional({ checkFalsy: true }).isURL().withMessage('Profile image must be a valid URL'),
];

const updateEmployeeRules = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email').optional().trim().isEmail().withMessage('Please provide a valid email').normalizeEmail(),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().trim().matches(/^\+?[0-9]{10,15}$/).withMessage('Phone must be 10-15 digits (optionally starting with +)'),
  body('department').optional().trim().notEmpty().withMessage('Department cannot be empty'),
  body('designation').optional().trim().notEmpty().withMessage('Designation cannot be empty'),
  body('salary').optional().isFloat({ min: 0 }).withMessage('Salary must be a non-negative number'),
  body('joiningDate').optional().isISO8601().withMessage('Joining date must be a valid date'),
  body('status').optional().isIn(STATUSES).withMessage('Status must be ACTIVE or INACTIVE'),
  body('role').optional().isIn(ROLES).withMessage('Invalid role'),
  body('reportingManager').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid manager id'),
  body('profileImage').optional({ checkFalsy: true }).isURL().withMessage('Profile image must be a valid URL'),
];

const assignManagerRules = [
  body('managerId')
    .optional({ nullable: true })
    .custom((v) => v === null || /^[a-f\d]{24}$/i.test(v))
    .withMessage('managerId must be a valid id or null'),
];

module.exports = { loginRules, createEmployeeRules, updateEmployeeRules, assignManagerRules };
