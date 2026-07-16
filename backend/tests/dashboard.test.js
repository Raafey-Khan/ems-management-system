const { setupDB, teardownDB, clearDB } = require('./setup');
const { app, request, createUser, createAndLogin } = require('./helpers');

beforeAll(setupDB);
afterAll(teardownDB);
afterEach(clearDB);

describe('GET /api/dashboard/stats', () => {
  it('returns aggregate counts', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    await createUser({ department: 'Sales' });
    await createUser({ department: 'Sales', status: 'INACTIVE' });
    await createUser({ department: 'Marketing' });

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.totalEmployees).toBe(4); // 3 + admin
    expect(d.activeEmployees).toBe(3);
    expect(d.inactiveEmployees).toBe(1);
    expect(d.departmentCount).toBe(3); // Sales, Marketing, Engineering (admin)
  });

  it('is not accessible to EMPLOYEE role', async () => {
    const { token } = await createAndLogin('EMPLOYEE');

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});
