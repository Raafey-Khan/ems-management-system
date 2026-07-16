const { parse } = require('csv-parse/sync');
const Employee = require('../models/Employee');
const { ApiError } = require('../middleware/error');
const { wouldCreateCycle } = require('../utils/hierarchy');

const MANAGER_POPULATE = { path: 'reportingManager', select: 'name email designation employeeId profileImage' };

// Fields an EMPLOYEE may edit on their own profile
const SELF_EDITABLE_FIELDS = ['phone', 'profileImage', 'password'];

// GET /api/employees?search=&department=&role=&status=&sortBy=&order=&page=&limit=
async function listEmployees(req, res, next) {
  try {
    const {
      search,
      department,
      role,
      status,
      sortBy = 'createdAt',
      order = 'desc',
      page = 1,
      limit = 10,
    } = req.query;

    const query = { isDeleted: false };

    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: rx }, { email: rx }, { employeeId: rx }];
    }
    if (department) query.department = department;
    if (role) query.role = role;
    if (status) query.status = status;

    const allowedSorts = ['name', 'joiningDate', 'createdAt', 'salary', 'department'];
    const sortField = allowedSorts.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = order === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

    const [employees, total] = await Promise.all([
      Employee.find(query)
        .populate(MANAGER_POPULATE)
        .sort({ [sortField]: sortOrder })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Employee.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        employees,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/employees/:id — admins/HR can view anyone, employees only themselves
async function getEmployee(req, res, next) {
  try {
    if (req.user.role === 'EMPLOYEE' && String(req.user._id) !== req.params.id) {
      throw new ApiError(403, 'You can only view your own profile.');
    }

    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false }).populate(MANAGER_POPULATE);
    if (!employee) throw new ApiError(404, 'Employee not found');

    res.json({ success: true, data: { employee } });
  } catch (err) {
    next(err);
  }
}

// POST /api/employees — SUPER_ADMIN or HR_MANAGER
async function createEmployee(req, res, next) {
  try {
    const payload = { ...req.body };

    // HR cannot create Super Admins
    if (req.user.role === 'HR_MANAGER' && payload.role === 'SUPER_ADMIN') {
      throw new ApiError(403, 'HR Managers cannot assign the Super Admin role.');
    }

    if (payload.reportingManager) {
      const manager = await Employee.findOne({ _id: payload.reportingManager, isDeleted: false });
      if (!manager) throw new ApiError(400, 'Reporting manager not found');
    }

    const employee = await Employee.create(payload);
    const populated = await Employee.findById(employee._id).populate(MANAGER_POPULATE);

    res.status(201).json({ success: true, message: 'Employee created successfully', data: { employee: populated } });
  } catch (err) {
    next(err);
  }
}

// PUT /api/employees/:id
async function updateEmployee(req, res, next) {
  try {
    const target = await Employee.findOne({ _id: req.params.id, isDeleted: false }).select('+password');
    if (!target) throw new ApiError(404, 'Employee not found');

    let updates = { ...req.body };
    delete updates.employeeId; // immutable
    delete updates.isDeleted;
    delete updates.deletedAt;

    if (req.user.role === 'EMPLOYEE') {
      if (String(req.user._id) !== req.params.id) {
        throw new ApiError(403, 'You can only edit your own profile.');
      }
      // Employees can only change a limited set of fields
      updates = Object.fromEntries(
        Object.entries(updates).filter(([key]) => SELF_EDITABLE_FIELDS.includes(key))
      );
      if (Object.keys(updates).length === 0) {
        throw new ApiError(400, `You can only update: ${SELF_EDITABLE_FIELDS.join(', ')}`);
      }
    } else if (req.user.role === 'HR_MANAGER') {
      // HR cannot promote anyone to Super Admin, nor edit an existing Super Admin
      if (target.role === 'SUPER_ADMIN') {
        throw new ApiError(403, 'HR Managers cannot edit Super Admin accounts.');
      }
      if (updates.role === 'SUPER_ADMIN') {
        throw new ApiError(403, 'HR Managers cannot assign the Super Admin role.');
      }
    }

    if (updates.reportingManager) {
      const manager = await Employee.findOne({ _id: updates.reportingManager, isDeleted: false });
      if (!manager) throw new ApiError(400, 'Reporting manager not found');
      if (await wouldCreateCycle(target._id, updates.reportingManager)) {
        throw new ApiError(400, 'This assignment would create a circular reporting chain.');
      }
    }

    Object.assign(target, updates);
    await target.save(); // save() so password hashing + validators run

    const populated = await Employee.findById(target._id).populate(MANAGER_POPULATE);
    res.json({ success: true, message: 'Employee updated successfully', data: { employee: populated } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/employees/:id — SUPER_ADMIN only (soft delete)
async function deleteEmployee(req, res, next) {
  try {
    if (String(req.user._id) === req.params.id) {
      throw new ApiError(400, 'You cannot delete your own account.');
    }

    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false });
    if (!employee) throw new ApiError(404, 'Employee not found');

    employee.isDeleted = true;
    employee.deletedAt = new Date();
    await employee.save({ validateBeforeSave: false });

    // Reassign direct reports of the deleted employee to nobody
    await Employee.updateMany({ reportingManager: employee._id }, { $set: { reportingManager: null } });

    res.json({ success: true, message: 'Employee deleted successfully (soft delete)' });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/employees/:id/manager — SUPER_ADMIN only
async function assignManager(req, res, next) {
  try {
    const { managerId = null } = req.body;

    const employee = await Employee.findOne({ _id: req.params.id, isDeleted: false });
    if (!employee) throw new ApiError(404, 'Employee not found');

    if (managerId) {
      const manager = await Employee.findOne({ _id: managerId, isDeleted: false });
      if (!manager) throw new ApiError(400, 'Reporting manager not found');
      if (await wouldCreateCycle(employee._id, managerId)) {
        throw new ApiError(400, 'This assignment would create a circular reporting chain.');
      }
    }

    employee.reportingManager = managerId;
    await employee.save({ validateBeforeSave: false });

    const populated = await Employee.findById(employee._id).populate(MANAGER_POPULATE);
    res.json({ success: true, message: 'Reporting manager updated', data: { employee: populated } });
  } catch (err) {
    next(err);
  }
}

// GET /api/employees/:id/reportees
async function getReportees(req, res, next) {
  try {
    const reportees = await Employee.find({ reportingManager: req.params.id, isDeleted: false })
      .select('employeeId name email designation department status role profileImage')
      .sort({ name: 1 });

    res.json({ success: true, data: { reportees, count: reportees.length } });
  } catch (err) {
    next(err);
  }
}

// GET /api/employees/meta/departments — distinct department list for filters
async function getDepartments(req, res, next) {
  try {
    const departments = await Employee.distinct('department', { isDeleted: false });
    res.json({ success: true, data: { departments: departments.sort() } });
  } catch (err) {
    next(err);
  }
}

// POST /api/employees/import — CSV bulk import (SUPER_ADMIN / HR_MANAGER)
async function importCSV(req, res, next) {
  try {
    if (!req.file) throw new ApiError(400, 'Please upload a CSV file (field name: "file")');

    let records;
    try {
      records = parse(req.file.buffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (e) {
      throw new ApiError(400, `Could not parse CSV: ${e.message}`);
    }

    if (records.length === 0) throw new ApiError(400, 'CSV file is empty');
    if (records.length > 500) throw new ApiError(400, 'Maximum 500 rows per import');

    const results = { created: 0, failed: 0, errors: [] };

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      try {
        const role = (row.role || 'EMPLOYEE').toUpperCase();
        if (req.user.role === 'HR_MANAGER' && role === 'SUPER_ADMIN') {
          throw new Error('HR Managers cannot import Super Admins');
        }
        await Employee.create({
          name: row.name,
          email: row.email,
          password: row.password || 'Welcome@123',
          phone: row.phone,
          department: row.department,
          designation: row.designation,
          salary: Number(row.salary),
          joiningDate: row.joiningDate,
          status: (row.status || 'ACTIVE').toUpperCase(),
          role,
        });
        results.created++;
      } catch (e) {
        results.failed++;
        results.errors.push({ row: i + 2, email: row.email || '(missing)', message: e.message });
      }
    }

    res.status(results.created > 0 ? 201 : 400).json({
      success: results.created > 0,
      message: `Import complete: ${results.created} created, ${results.failed} failed`,
      data: results,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  assignManager,
  getReportees,
  getDepartments,
  importCSV,
};
