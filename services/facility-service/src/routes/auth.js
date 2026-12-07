const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb, getQuery } = require('../db/database');
const { ProblemError } = require('../middlewares/problemHandler');
const { JWT_SECRET } = require('../middlewares/auth');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return next(
        new ProblemError({
          status: 400,
          title: 'Invalid Request Payload',
          detail: 'Field username dan password wajib diisi.',
          type: 'https://laporfasilitas.local/errors/validation-error',
        })
      );
    }

    const db = getDb();
    const user = await getQuery(db, 'SELECT * FROM users WHERE username = ?', [username]);

    if (!user) {
      return next(
        new ProblemError({
          status: 401,
          title: 'Authentication Failed',
          detail: 'Username atau password salah.',
          type: 'https://laporfasilitas.local/errors/authentication-failed',
        })
      );
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return next(
        new ProblemError({
          status: 401,
          title: 'Authentication Failed',
          detail: 'Username atau password salah.',
          type: 'https://laporfasilitas.local/errors/authentication-failed',
        })
      );
    }

    const expiresIn = 3600;
    const secret = process.env.JWT_SECRET || JWT_SECRET;
    const payload = {
      sub: user.id,
      id: user.id,
      username: user.username,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, secret, {
      algorithm: 'HS256',
      expiresIn,
    });

    return res.status(200).json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresIn,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;