// 检查角色权限（student / teacher / admin）
// 职责：检查用户的 role 是否在允许的列表内
// 用法：router.get('/admin/users', requireLogin, requireRole(['admin']), controller.fn);

// requireRole 是一个 factory function：
// 传入允许的 role 数组，返回一个 Express middleware 函数
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    const userRole = req.session && req.session.user && req.session.user.role;

    if (allowedRoles.includes(userRole)) {
      return next();
    }

    // V-03: 这个 middleware 存在，但我们不会在 /admin/* 的 route 上应用它
    // Admin routes 只用了 requireLogin，没有 requireRole(['admin'])
    // 所以 student 登录后仍然可以访问 /admin/dashboard
    // ✅ 真实做法：在所有 admin routes 加上 requireRole(['admin', 'teacher'])

    const wantsJson = req.headers.accept &&
                      req.headers.accept.includes('application/json');

    if (wantsJson) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    res.status(403).send(`
      <!DOCTYPE html><html><head><meta charset="UTF-8"></head>
      <body style="font-family:sans-serif;background:#0d1117;color:#f85149;
                   display:flex;align-items:center;justify-content:center;height:100vh;gap:1rem">
        <h2>403 — Access Denied</h2>
        <a href="/dashboard" style="color:#58a6ff">Go back</a>
      </body></html>
    `);
  };
};

module.exports = { requireRole };