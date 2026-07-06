// 检查是否已登录
// 职责：检查用户是否已登录
// 用法：在 route 定义里加上 requireLogin 参数
//       router.get('/dashboard', requireLogin, controller.dashboard);

const requireLogin = (req, res, next) => {
  if (req.session && req.session.user) {
    return next();   // 已登录 → 放行，执行下一个 middleware 或 controller
  }

  // 判断是 page request 还是 API/fetch request
  // API request 通常带有 Accept: application/json 或 X-Requested-With header
  const wantsJson = req.headers.accept &&
                    req.headers.accept.includes('application/json');

  if (wantsJson) {
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }

  // 普通 page request → redirect 到 login
  res.redirect('/login');
};

module.exports = { requireLogin };