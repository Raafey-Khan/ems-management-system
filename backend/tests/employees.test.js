const { setupDB, teardownDB, clearDB } = require('./setup');
const { app, request, employeePayload, createUser, createAndLogin } = require('./helpers');
const Employee = require('../src/models/Employee');

beforeAll(setupDB);
afterAll(teardownDB);
afterEach(clearDB);

describe('Employee CRUD + RBAC', () => {
  it('SUPER_ADMIN can create an employee (auto employee ID)', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send(employeePayload({ name: 'New Hire' }));

    expect(res.status).toBe(201);
    expect(res.body.data.employee.employeeId).toMatch(/^EMP-\d{4}$/);
    expect(res.body.data.employee.name).toBe('New Hire');
  });

  it('rejects invalid payloads (bad email, phone, negative salary)', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send(employeePayload({ email: 'bad', phone: '123', salary: -5 }));

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'phone', 'salary']));
  });

  it('rejects duplicate emails with 409', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const payload = employeePayload({ email: 'dupe@test.com' });

    await request(app).post('/api/employees').set('Authorization', `Bearer ${token}`).send(payload);
    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...employeePayload(), email: 'dupe@test.com' });

    expect(res.status).toBe(409);
  });

  it('HR_MANAGER cannot create a SUPER_ADMIN', async () => {
    const { token } = await createAndLogin('HR_MANAGER');

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send(employeePayload({ role: 'SUPER_ADMIN' }));

    expect(res.status).toBe(403);
  });

  it('HR_MANAGER cannot delete employees', async () => {
    const { token } = await createAndLogin('HR_MANAGER');
    const victim = await createUser();

    const res = await request(app)
      .delete(`/api/employees/${victim._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('EMPLOYEE cannot list employees', async () => {
    const { token } = await createAndLogin('EMPLOYEE');

    const res = await request(app).get('/api/employees').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('EMPLOYEE can view own profile but not others', async () => {
    const { token, user } = await createAndLogin('EMPLOYEE');
    const other = await createUser();

    const own = await request(app)
      .get(`/api/employees/${user._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(own.status).toBe(200);

    const notOwn = await request(app)
      .get(`/api/employees/${other._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(notOwn.status).toBe(403);
  });

  it('EMPLOYEE can update own phone but not own salary/role', async () => {
    const { token, user } = await createAndLogin('EMPLOYEE');

    const phoneRes = await request(app)
      .put(`/api/employees/${user._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9998887776' });
    expect(phoneRes.status).toBe(200);
    expect(phoneRes.body.data.employee.phone).toBe('9998887776');

    const salaryRes = await request(app)
      .put(`/api/employees/${user._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ salary: 999999, role: 'SUPER_ADMIN' });
    expect(salaryRes.status).toBe(400);

    const fresh = await Employee.findById(user._id);
    expect(fresh.role).toBe('EMPLOYEE');
    expect(fresh.salary).toBe(50000);
  });

  it('soft delete hides employee from list and blocks login', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const victim = await createUser({ email: 'victim@test.com', password: 'Secret@12' });

    const del = await request(app)
      .delete(`/api/employees/${victim._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const stored = await Employee.findById(victim._id);
    expect(stored.isDeleted).toBe(true);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'victim@test.com', password: 'Secret@12' });
    expect(login.status).toBe(401);
  });

  it('supports search, filter, sort and pagination', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    await createUser({ name: 'Alice Zeta', department: 'Sales', joiningDate: '2020-01-01' });
    await createUser({ name: 'Bob Alpha', department: 'Sales', joiningDate: '2022-01-01' });
    await createUser({ name: 'Carol Mid', department: 'Marketing', joiningDate: '2021-01-01' });

    const search = await request(app)
      .get('/api/employees?search=alice')
      .set('Authorization', `Bearer ${token}`);
    expect(search.body.data.employees).toHaveLength(1);
    expect(search.body.data.employees[0].name).toBe('Alice Zeta');

    const filtered = await request(app)
      .get('/api/employees?department=Sales')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.body.data.employees).toHaveLength(2);

    const sorted = await request(app)
      .get('/api/employees?department=Sales&sortBy=joiningDate&order=asc')
      .set('Authorization', `Bearer ${token}`);
    expect(sorted.body.data.employees[0].name).toBe('Alice Zeta');

    const paged = await request(app)
      .get('/api/employees?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(paged.body.data.employees).toHaveLength(2);
    expect(paged.body.data.pagination.total).toBe(4); // 3 + the admin
    expect(paged.body.data.pagination.totalPages).toBe(2);
  });
});
