const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// For machines rather than people: does the request carry this Bearer secret?
function hasBearer(req, secret) {
  const given = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, ''));
  const wanted = Buffer.from(secret);
  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
}

module.exports = { authenticate, hasBearer };
