const { setupDB, teardownDB, clearDB } = require('./setup');
const { app, request, createUser, createAndLogin } = require('./helpers');

beforeAll(setupDB);
afterAll(teardownDB);
afterEach(clearDB);

describe('Organizational hierarchy', () => {
  it('assigns a reporting manager', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const manager = await createUser({ name: 'Manager' });
    const report = await createUser({ name: 'Report' });

    const res = await request(app)
      .patch(`/api/employees/${report._id}/manager`)
      .set('Authorization', `Bearer ${token}`)
      .send({ managerId: String(manager._id) });

    expect(res.status).toBe(200);
    expect(res.body.data.employee.reportingManager._id).toBe(String(manager._id));
  });

  it('prevents self-reporting', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const emp = await createUser();

    const res = await request(app)
      .patch(`/api/employees/${emp._id}/manager`)
      .set('Authorization', `Bearer ${token}`)
      .send({ managerId: String(emp._id) });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/circular/i);
  });

  it('prevents circular chains (A -> B -> C, then C managing A)', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const a = await createUser({ name: 'Alpha' });
    const b = await createUser({ name: 'Beta' });
    const c = await createUser({ name: 'Gamma' });

    const assign = (empId, managerId) =>
      request(app)
        .patch(`/api/employees/${empId}/manager`)
        .set('Authorization', `Bearer ${token}`)
        .send({ managerId: String(managerId) });

    expect((await assign(b._id, a._id)).status).toBe(200);
    expect((await assign(c._id, b._id)).status).toBe(200);

    const cycle = await assign(a._id, c._id);
    expect(cycle.status).toBe(400);
    expect(cycle.body.message).toMatch(/circular/i);
  });

  it('only SUPER_ADMIN can assign managers', async () => {
    const { token } = await createAndLogin('HR_MANAGER');
    const manager = await createUser();
    const emp = await createUser();

    const res = await request(app)
      .patch(`/api/employees/${emp._id}/manager`)
      .set('Authorization', `Bearer ${token}`)
      .send({ managerId: String(manager._id) });

    expect(res.status).toBe(403);
  });

  it('builds the organization tree with direct reports', async () => {
    const { token, user: admin } = await createAndLogin('SUPER_ADMIN');
    const lead = await createUser({ name: 'Lead', reportingManager: admin._id });
    await createUser({ name: 'Dev One', reportingManager: lead._id });
    await createUser({ name: 'Dev Two', reportingManager: lead._id });

    const res = await request(app)
      .get('/api/organization/tree')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const roots = res.body.data.tree;
    expect(roots).toHaveLength(1);
    const leadNode = roots[0].directReports.find((n) => n.name === 'Lead');
    expect(leadNode.directReports).toHaveLength(2);
  });

  it('lists direct reportees of an employee', async () => {
    const { token } = await createAndLogin('SUPER_ADMIN');
    const manager = await createUser({ name: 'Boss' });
    await createUser({ name: 'R1', reportingManager: manager._id });
    await createUser({ name: 'R2', reportingManager: manager._id });

    const res = await request(app)
      .get(`/api/employees/${manager._id}/reportees`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(2);
  });
});
