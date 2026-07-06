// src/middleware/apiAuthMiddleware.js
// JWT-based authentication for /api/v1/ routes
// VULN V-API-1: tokens have no expiry; secret is intentionally weak

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'myedusecret123';

// ─── Sign a new token ─────────────────────────────────────────────────────────
// VULN: no expiresIn option — token never expires
const signToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET);
  // ✅ Real fix: jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' })
};

// ─── Verify token middleware ──────────────────────────────────────────────────
const requireApiAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error:   'Missing or invalid Authorization header',
      hint:    'Use: Authorization: Bearer <token>'
    });
  }

  const token = authHeader.slice(7); // strip "Bearer "

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.apiUser = decoded;   // attach decoded payload to request
    next();
  } catch (err) {
    // VULN V-07 (API flavour): error detail exposed
    return res.status(401).json({
      success: false,
      error:   err.message,    // e.g. "invalid signature", "jwt malformed"
      type:    err.name
    });
  }
};

// ─── Optional auth (for endpoints that work with or without token) ────────────
const optionalApiAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      req.apiUser = jwt.verify(authHeader.slice(7), JWT_SECRET);
    } catch {
      req.apiUser = null;
    }
  }
  next();
};

module.exports = { signToken, requireApiAuth, optionalApiAuth, JWT_SECRET };