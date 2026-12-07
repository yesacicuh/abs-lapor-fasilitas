const jwt = require('jsonwebtoken');
const { ProblemError } = require('./problemHandler');

const JWT_SECRET = process.env.JWT_SECRET || 'rahasia-super-aman-laporfasilitas-2026';

function authenticateJwt(req, _res, next) {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      new ProblemError({
        status: 401,
        title: 'Unauthorized',
        detail: 'Header Authorization dengan format Bearer token wajib disertakan.',
        type: 'https://laporfasilitas.local/errors/unauthorized',
      })
    );
  }

  const token = authHeader.slice(7).trim();
  const secret = process.env.JWT_SECRET || JWT_SECRET;

  try {
    const payload = jwt.verify(token, secret);
    req.user = {
      id: payload.sub || payload.id,
      username: payload.username,
      role: payload.role,
    };
    return next();
  } catch {
    return next(
      new ProblemError({
        status: 401,
        title: 'Invalid Token',
        detail: 'Token JWT tidak valid atau sudah kedaluwarsa.',
        type: 'https://laporfasilitas.local/errors/invalid-token',
      })
    );
  }
}

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        new ProblemError({
          status: 403,
          title: 'Forbidden',
          detail: `Akses ditolak. Endpoint ini hanya dapat diakses oleh role: ${allowedRoles.join(', ')}.`,
          type: 'https://laporfasilitas.local/errors/forbidden',
        })
      );
    }
    return next();
  };
}

module.exports = {
  authenticateJwt,
  requireRole,
  JWT_SECRET,
};