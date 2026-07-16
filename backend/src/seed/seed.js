/**
 * Seeds the database with a Super Admin, an HR Manager and a realistic
 * organization of employees with a multi-level reporting hierarchy.
 *
 * Usage: npm run seed
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Employee = require('../models/Employee');

const avatar = (seed) => `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}`;

const PEOPLE = [
  // [name, email, phone, department, designation, salary, joiningDate, status, role, managerEmail]
  ['Arjun Mehta', 'admin@ems.com', '+919810000001', 'Executive', 'Chief Executive Officer', 350000, '2018-01-15', 'ACTIVE', 'SUPER_ADMIN', null],
  ['Priya Sharma', 'hr@ems.com', '+919810000002', 'Human Resources', 'HR Manager', 140000, '2019-03-22', 'ACTIVE', 'HR_MANAGER', 'admin@ems.com'],
  ['Rohan Verma', 'rohan.verma@ems.com', '+919810000003', 'Engineering', 'VP of Engineering', 280000, '2018-06-01', 'ACTIVE', 'EMPLOYEE', 'admin@ems.com'],
  ['Sneha Kapoor', 'sneha.kapoor@ems.com', '+919810000004', 'Engineering', 'Engineering Manager', 190000, '2019-08-12', 'ACTIVE', 'EMPLOYEE', 'rohan.verma@ems.com'],
  ['Aditya Rao', 'aditya.rao@ems.com', '+919810000005', 'Engineering', 'Senior Software Engineer', 150000, '2020-02-10', 'ACTIVE', 'EMPLOYEE', 'sneha.kapoor@ems.com'],
  ['Ishita Nair', 'ishita.nair@ems.com', '+919810000006', 'Engineering', 'Software Engineer', 110000, '2021-07-05', 'ACTIVE', 'EMPLOYEE', 'sneha.kapoor@ems.com'],
  ['Kabir Singh', 'kabir.singh@ems.com', '+919810000007', 'Engineering', 'Software Engineer', 105000, '2022-01-17', 'ACTIVE', 'EMPLOYEE', 'sneha.kapoor@ems.com'],
  ['Meera Iyer', 'meera.iyer@ems.com', '+919810000008', 'Engineering', 'DevOps Engineer', 125000, '2021-04-19', 'ACTIVE', 'EMPLOYEE', 'rohan.verma@ems.com'],
  ['Vikram Malhotra', 'vikram.malhotra@ems.com', '+919810000009', 'Sales', 'VP of Sales', 260000, '2018-09-03', 'ACTIVE', 'EMPLOYEE', 'admin@ems.com'],
  ['Ananya Joshi', 'ananya.joshi@ems.com', '+919810000010', 'Sales', 'Account Executive', 95000, '2022-05-23', 'ACTIVE', 'EMPLOYEE', 'vikram.malhotra@ems.com'],
  ['Dev Patel', 'dev.patel@ems.com', '+919810000011', 'Sales', 'Sales Development Rep', 70000, '2023-02-14', 'ACTIVE', 'EMPLOYEE', 'vikram.malhotra@ems.com'],
  ['Riya Desai', 'riya.desai@ems.com', '+919810000012', 'Marketing', 'Marketing Lead', 130000, '2020-11-09', 'ACTIVE', 'EMPLOYEE', 'admin@ems.com'],
  ['Sameer Khan', 'sameer.khan@ems.com', '+919810000013', 'Marketing', 'Content Strategist', 85000, '2022-08-01', 'ACTIVE', 'EMPLOYEE', 'riya.desai@ems.com'],
  ['Tanvi Bhatt', 'tanvi.bhatt@ems.com', '+919810000014', 'Finance', 'Finance Manager', 160000, '2019-12-02', 'ACTIVE', 'EMPLOYEE', 'admin@ems.com'],
  ['Nikhil Menon', 'nikhil.menon@ems.com', '+919810000015', 'Finance', 'Accountant', 80000, '2021-10-11', 'INACTIVE', 'EMPLOYEE', 'tanvi.bhatt@ems.com'],
  ['Pooja Reddy', 'pooja.reddy@ems.com', '+919810000016', 'Human Resources', 'HR Executive', 75000, '2022-03-28', 'ACTIVE', 'EMPLOYEE', 'hr@ems.com'],
  ['Employee Demo', 'employee@ems.com', '+919810000017', 'Engineering', 'Junior Software Engineer', 65000, '2023-06-19', 'ACTIVE', 'EMPLOYEE', 'sneha.kapoor@ems.com'],
];

const PASSWORDS = {
  'admin@ems.com': 'Admin@123',
  'hr@ems.com': 'Hr@12345',
  'employee@ems.com': 'Employee@123',
};

async function seed() {
  await connectDB();
  console.log('Connected. Clearing existing data...');

  await Employee.deleteMany({});
  await mongoose.model('Counter').deleteMany({});

  const byEmail = {};

  // Pass 1: create everyone (sequentially so employee IDs are deterministic)
  for (const [name, email, phone, department, designation, salary, joiningDate, status, role] of PEOPLE) {
    const doc = await Employee.create({
      name,
      email,
      password: PASSWORDS[email] || 'Welcome@123',
      phone,
      department,
      designation,
      salary,
      joiningDate,
      status,
      role,
      profileImage: avatar(name),
    });
    byEmail[email] = doc;
    console.log(`  Created ${doc.employeeId}  ${name} (${role})`);
  }

  // Pass 2: wire up the reporting hierarchy
  for (const [, email, , , , , , , , managerEmail] of PEOPLE) {
    if (managerEmail) {
      await Employee.updateOne(
        { _id: byEmail[email]._id },
        { $set: { reportingManager: byEmail[managerEmail]._id } }
      );
    }
  }

  console.log('\nSeed complete. Login credentials:');
  console.log('  Super Admin : admin@ems.com    / Admin@123');
  console.log('  HR Manager  : hr@ems.com       / Hr@12345');
  console.log('  Employee    : employee@ems.com / Employee@123');
  console.log('  (all others): Welcome@123');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
