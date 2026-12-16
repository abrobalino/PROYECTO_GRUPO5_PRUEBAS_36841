const request = require('supertest');
const app = require('../server');
const { verificarToken } = require('../controllers/auth.controller');

describe('Pruebas de Autenticacion (/api/auth)', () => {
  it('Debe rechazar con 400 si faltan usuario o contrasena', async () => {
    const res = await request(app).post('/api/auth/login').send({ usuario: '' });
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });

  it('Debe rechazar con 401 si las credenciales son incorrectas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'invalido', password: 'mal' });
    expect(res.status).toBe(401);
    expect(res.body.mensaje).toBe('Credenciales incorrectas.');
  });

  it('Debe iniciar sesion con credenciales de admin y validar el token en /api/auth/me', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ usuario: 'admin', password: process.env.ADMIN_PASSWORD || 'admin123' });

    expect(login.status).toBe(200);
    expect(login.body.ok).toBe(true);
    expect(login.body.token).toBeTruthy();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer ' + login.body.token);

    expect(me.status).toBe(200);
    expect(me.body.ok).toBe(true);
    expect(me.body.usuario.usuario).toBe('admin');
  });

  it('Debe rechazar /api/auth/me sin token o con token manipulado', async () => {
    const sinToken = await request(app).get('/api/auth/me');
    expect(sinToken.status).toBe(401);

    const invalido = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer token.manipulado');
    expect(invalido.status).toBe(401);
    expect(verificarToken('sin-punto')).toBeNull();
  });

  it('Debe cerrar sesion correctamente en /api/auth/logout', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

