// Enforce role-based access control on protected routes

const requireRole = (allowedRoles) => (req, res, next) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  if (!allowedRoles.includes(req.session.user.role)) {

    // Authenticated but wrong role → 403, not redirect (clearer)
    
    return res.status(403).send('Forbidden: insufficient privileges');
  }
  next();
};

module.exports = { requireRole };