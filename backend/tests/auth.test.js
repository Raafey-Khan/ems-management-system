const { setupDB, teardownDB, clearDB } = require('./setup');
const { app, request, createUser } = require('./helpers');

beforeAll(setupDB);
afterAll(teardownDB);
afterEach(clearDB);

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials and returns a token + user', async () => {
    await createUser({ email: 'admin@test.com', password: 'Secret@12', role: 'SUPER_ADMIN' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Secret@12' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('admin@test.com');
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('rejects invalid password', async () => {
    await createUser({ email: 'admin@test.com', password: 'Secret@12' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'wrong-pass' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects unknown email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@test.com', password: 'whatever1' });

    expect(res.status).toBe(401);
  });

  it('rejects inactive accounts', async () => {
    await createUser({ email: 'inactive@test.com', password: 'Secret@12', status: 'INACTIVE' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@test.com', password: 'Secret@12' });

    expect(res.status).toBe(403);
  });

  it('validates the email format', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'x' });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });
});

describe('Protected routes', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a garbage token', async () => {
    const res = await request(app)
      .get('/api/employees')
      .set('Authorization', 'Bearer not.a.token');
    expect(res.status).toBe(401);
  });
});
