// =============================================================================
// auth.controller.js  -  AUTENTICACION CON TOKENS FIRMADOS (HMAC-SHA256)
// =============================================================================

const crypto = require('node:crypto');
const { mecanicos } = require('../datos');

const SECRET = () => process.env.SESSION_SECRET || 'taller-mecanico-secret';
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas

function crearToken(payload) {
  const cuerpo = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS
  };
  const datos = Buffer.from(JSON.stringify(cuerpo)).toString('base64url');
  const firma = crypto.createHmac('sha256', SECRET()).update(datos).digest('base64url');
  return `${datos}.${firma}`;
}

function verificarToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [datos, firma] = token.split('.');
  const esperada = crypto.createHmac('sha256', SECRET()).update(datos).digest('base64url');
  if (firma !== esperada) return null;

  try {
    const payload = JSON.parse(Buffer.from(datos, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// POST /api/auth/login
function login(req, res) {
  const usuario = String(req.body?.usuario || '').trim();
  const password = String(req.body?.password || '');

  if (!usuario || !password) {
    return res.status(400).json({ ok: false, mensaje: 'Ingrese usuario y contrasena.' });
  }

  // 1. Buscar en mecanicos activos cargados desde Firestore
  const mec = mecanicos.find(m => m.usuario === usuario && m.activo !== false);
  if (mec && mec.password === password) {
    const perfil = { id: mec.id, usuario: mec.usuario, nombres: mec.nombres, rol: mec.rol };
    return res.json({ ok: true, token: crearToken(perfil), usuario: perfil });
  }

  // 2. Respaldo con credenciales de administrador configuradas en .env
  const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
  if (usuario === 'admin' && password === adminPass) {
    const perfil = { id: 0, usuario: 'admin', nombres: 'Administrador', rol: 'ADMIN' };
    return res.json({ ok: true, token: crearToken(perfil), usuario: perfil });
  }

  return res.status(401).json({ ok: false, mensaje: 'Credenciales incorrectas.' });
}

// GET /api/auth/me
function me(req, res) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verificarToken(token);

  if (!payload) {
    return res.status(401).json({ ok: false, mensaje: 'Sesion no valida o expirada.' });
  }
  return res.json({ ok: true, usuario: payload });
}

// POST /api/auth/logout
function logout(req, res) {
  return res.json({ ok: true, mensaje: 'Sesion cerrada correctamente.' });
}

module.exports = { login, me, logout, crearToken, verificarToken };

