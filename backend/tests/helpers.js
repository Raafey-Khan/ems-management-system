const request = require('supertest');
const app = require('../src/app');
const Employee = require('../src/models/Employee');

let emailCounter = 0;

function employeePayload(overrides = {}) {
  emailCounter += 1;
  return {
    name: 'Test Person',
    email: `person${emailCounter}@test.com`,
    password: 'Password@1',
    phone: '9876543210',
    department: 'Engineering',
    designation: 'Engineer',
    salary: 50000,
    joiningDate: '2023-01-01',
    ...overrides,
  };
}

async function createUser(overrides = {}) {
  return Employee.create(employeePayload(overrides));
}

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.token;
}

async function createAndLogin(role) {
  const payload = employeePayload({ role });
  await Employee.create(payload);
  const token = await loginAs(payload.email, payload.password);
  const user = await Employee.findOne({ email: payload.email });
  return { token, user };
}

module.exports = { app, request, employeePayload, createUser, loginAs, createAndLogin };
