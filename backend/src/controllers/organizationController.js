const Employee = require('../models/Employee');

/**
 * GET /api/organization/tree
 * Builds the full reporting tree in a single query, then links nodes in memory.
 * Employees without a manager (or whose manager was deleted) become roots.
 */
async function getOrganizationTree(req, res, next) {
  try {
    const employees = await Employee.find({ isDeleted: false })
      .select('employeeId name email designation department role status profileImage reportingManager')
      .lean();

    const nodes = new Map();
    employees.forEach((e) => nodes.set(String(e._id), { ...e, directReports: [] }));

    const roots = [];
    for (const node of nodes.values()) {
      const managerKey = node.reportingManager ? String(node.reportingManager) : null;
      if (managerKey && nodes.has(managerKey)) {
        nodes.get(managerKey).directReports.push(node);
      } else {
        roots.push(node);
      }
    }

    // Stable ordering: managers with more reports first, then by name
    const sortTree = (list) => {
      list.sort((a, b) => b.directReports.length - a.directReports.length || a.name.localeCompare(b.name));
      list.forEach((n) => sortTree(n.directReports));
    };
    sortTree(roots);

    res.json({ success: true, data: { tree: roots, totalEmployees: employees.length } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/dashboard/stats
 * Aggregated counts for the dashboard cards + charts.
 */
async function getDashboardStats(req, res, next) {
  try {
    const [statusAgg, departmentAgg, roleAgg, recentJoiners] = await Promise.all([
      Employee.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Employee.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Employee.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      Employee.find({ isDeleted: false })
        .sort({ joiningDate: -1 })
        .limit(5)
        .select('employeeId name designation department joiningDate profileImage'),
    ]);

    const active = statusAgg.find((s) => s._id === 'ACTIVE')?.count || 0;
    const inactive = statusAgg.find((s) => s._id === 'INACTIVE')?.count || 0;

    res.json({
      success: true,
      data: {
        totalEmployees: active + inactive,
        activeEmployees: active,
        inactiveEmployees: inactive,
        departmentCount: departmentAgg.length,
        departments: departmentAgg.map((d) => ({ name: d._id, count: d.count })),
        roles: roleAgg.map((r) => ({ role: r._id, count: r.count })),
        recentJoiners,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getOrganizationTree, getDashboardStats };
