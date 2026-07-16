const Employee = require('../models/Employee');

/**
 * Returns true if assigning `managerId` as the manager of `employeeId`
 * would create a cycle in the reporting chain (including self-reporting).
 */
async function wouldCreateCycle(employeeId, managerId) {
  if (!managerId) return false;
  if (String(employeeId) === String(managerId)) return true;

  let current = managerId;
  const seen = new Set();

  while (current) {
    const key = String(current);
    if (key === String(employeeId)) return true;
    if (seen.has(key)) return true; // pre-existing cycle safety guard
    seen.add(key);

    const manager = await Employee.findById(current).select('reportingManager').lean();
    current = manager ? manager.reportingManager : null;
  }
  return false;
}

module.exports = { wouldCreateCycle };
