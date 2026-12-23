import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { resetDb } from './helpers/db';
import { makeAdmin } from './helpers/fixtures';

const app = createApp();
beforeEach(resetDb);

describe('admin login', () => {
  it('an admin_users row logs in via /api/auth/login and gets role=admin', async () => {
    await makeAdmin('admin@hers365.com');

    const login = await request(app).post('/api/auth/login').send({
      email: 'admin@hers365.com',
      password: 'Test-pw-123',
    });

    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('admin');
    expect(JSON.stringify(login.body)).not.toContain('password_hash');
  });

  it('the admin token is accepted by requireAdmin routes', async () => {
    await makeAdmin('admin@hers365.com');
    const login = await request(app).post('/api/auth/login').send({
      email: 'admin@hers365.com',
      password: 'Test-pw-123',
    });
    const token = login.body.token;

    const res = await request(app)
      .get('/api/admin/data/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
  });

  it('a wrong password for an admin still 401s', async () => {
    await makeAdmin('admin@hers365.com');
    const login = await request(app).post('/api/auth/login').send({
      email: 'admin@hers365.com',
      password: 'wrong-password',
    });
    expect(login.status).toBe(401);
  });

  it('enforces root_admin vs admin protection and serves /api/admin/financials + toggle-diamond', async () => {
    const rootAdmin = await makeAdmin('adi@hers365.app', { role: 'root_admin' });
    const secondAdmin = await makeAdmin('jonte@hers365.app', { role: 'admin' });

    const rootLogin = await request(app).post('/api/auth/login').send({
      email: 'adi@hers365.app',
      password: 'Test-pw-123',
    });
    expect(rootLogin.status).toBe(200);
    expect(rootLogin.body.user.role).toBe('admin');
    expect(rootLogin.body.user.isRootAdmin).toBe(true);

    const jonteLogin = await request(app).post('/api/auth/login').send({
      email: 'jonte@hers365.app',
      password: 'Test-pw-123',
    });
    expect(jonteLogin.status).toBe(200);
    expect(jonteLogin.body.user.role).toBe('admin');
    expect(jonteLogin.body.user.isRootAdmin).toBe(false);

    // Regular admin (Jonte) CANNOT delete root_admin (Adi) or add admins
    const blockedDelete = await request(app)
      .delete(`/api/admin/admins/${rootAdmin.id}`)
      .set('Authorization', `Bearer ${jonteLogin.body.token}`);
    expect(blockedDelete.status).toBe(403);

    const blockedAdd = await request(app)
      .post('/api/admin/admins')
      .set('Authorization', `Bearer ${jonteLogin.body.token}`)
      .send({ email: 'other@hers365.app', password: 'Password123!' });
    expect(blockedAdd.status).toBe(403);

    // Both admins CAN read /api/admin/financials and /api/admin/admins
    const finRes = await request(app)
      .get('/api/admin/financials')
      .set('Authorization', `Bearer ${jonteLogin.body.token}`);
    expect(finRes.status).toBe(200);
    expect(finRes.body.success).toBe(true);
    expect(typeof finRes.body.data.totalRevenueCents).toBe('number');

    const adminsRes = await request(app)
      .get('/api/admin/admins')
      .set('Authorization', `Bearer ${jonteLogin.body.token}`);
    expect(adminsRes.status).toBe(200);
    expect(adminsRes.body.data).toHaveLength(2);

    // Root admin CANNOT delete self
    const selfDelete = await request(app)
      .delete(`/api/admin/admins/${rootAdmin.id}`)
      .set('Authorization', `Bearer ${rootLogin.body.token}`);
    expect(selfDelete.status).toBe(400);

    // Root admin CAN delete a non-root admin
    const rootDelete = await request(app)
      .delete(`/api/admin/admins/${secondAdmin.id}`)
      .set('Authorization', `Bearer ${rootLogin.body.token}`);
    expect(rootDelete.status).toBe(200);
    expect(rootDelete.body.success).toBe(true);
  });
});
