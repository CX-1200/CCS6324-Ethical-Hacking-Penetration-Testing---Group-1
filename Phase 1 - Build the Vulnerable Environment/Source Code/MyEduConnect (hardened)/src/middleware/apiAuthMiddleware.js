const jwt = require('jsonwebtoken');

// FIX V-API-1: 密钥从环境变量读(高熵),不再硬编码
const JWT_SECRET = process.env.JWT_SECRET;

// 用于签发 token(login 时调用)
const signToken = (payload) => jwt.sign(
  payload,
  JWT_SECRET,
  { expiresIn: '15m', algorithm: 'HS256' }   // FIX V-API-1: 短过期 + 固定算法
);

// 验证中间件
const apiAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, error: 'Token required' });
  }
  try {
    // FIX V-API-1: 强制算法,防 alg:none / 算法混淆攻击
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.apiUser = decoded;   // { id, role }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
};

// FIX V-API-5: 功能级角色守卫
const requireApiRole = (roles) => (req, res, next) => {
  if (!req.apiUser || !roles.includes(req.apiUser.role)) {
    return res.status(403).json({ success: false, error: 'Insufficient privileges' });
  }
  next();
};

module.exports = { apiAuth, signToken, requireApiRole };