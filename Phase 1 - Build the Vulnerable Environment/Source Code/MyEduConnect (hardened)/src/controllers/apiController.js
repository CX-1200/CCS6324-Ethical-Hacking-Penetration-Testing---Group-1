// src/controllers/apiController.js
// REST API v1 handlers — intentional vulnerabilities documented inline

const db       = require('../config/db');
const crypto   = require('crypto');
const { signToken } = require('../middleware/apiAuthMiddleware');
const he = require('he');

const bcrypt = require('bcrypt');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

// ─── Helper: standard JSON response ──────────────────────────────────────────
const ok   = (res, data, status = 200)  => res.status(status).json({ success: true,  ...data });
const fail = (res, error, status = 400) => res.status(status).json({ success: false, error });

// ═══════════════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════════════

exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Missing credentials' });
  }
  try {
    const [rows] = await db.query(
      'SELECT id, username, role, password FROM users WHERE username=?', [username]
    );
    if (rows.length === 0)
      return res.status(401).json({ success: false, error: 'Invalid credentials' });

    const user = rows[0];
    // 支持 bcrypt 和 legacy md5
    let ok = false;
    if (user.password.startsWith('$2')) {
      ok = await bcrypt.compare(password, user.password);
    } else {
      const crypto = require('crypto');
      ok = user.password === crypto.createHash('md5').update(password).digest('hex');
    }
    if (!ok)
      return res.status(401).json({ success: false, error: 'Invalid credentials' });

    // FIX V-API-1: signToken 带 15m 过期
    const token = signToken({ id: user.id, role: user.role });
    return res.json({ success: true, token });
  } catch (err) {
    console.error('[API LOGIN]', err.message);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};

// GET /api/v1/auth/me
exports.me = async (req, res) => {
  const [[user]] = await db.query(
    `SELECT id, username, full_name, email, role, school, created_at
     FROM users WHERE id = ?`,
    [req.apiUser.id]
  );
  if (!user) return fail(res, 'User not found', 404);
  return ok(res, { user });
};

// ═══════════════════════════════════════════════════════════════════════
// USERS
// ═══════════════════════════════════════════════════════════════════════

exports.listUsers = async (req, res) => {
  // FIX V-API-5: 角色守卫在路由层(见下),这里再保险一次
  if (req.apiUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Admin only' });
  }
  // FIX V-API-4: 明确列出字段,排除 password
  const [users] = await db.query(
    'SELECT id, username, email, full_name, role, school FROM users'
  );
  res.json({ success: true, users });
};

exports.getUser = async (req, res) => {
  const targetId = req.params.id;
  // FIX V-API-2: 归属验证
  if (String(req.apiUser.id) !== String(targetId) && req.apiUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  // FIX V-API-4: SELECT 不含 password
  const [[u]] = await db.query(
    'SELECT id, username, email, full_name, role, school FROM users WHERE id=?',
    [targetId]
  );
  if (!u) return res.status(404).json({ success: false, error: 'Not found' });
  res.json({ success: true, user: u });
};

exports.updateUser = async (req, res) => {
  const targetId = req.params.id;
  // FIX V-API-2: 归属
  if (String(req.apiUser.id) !== String(targetId) && req.apiUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  // FIX V-API-3: 只接受白名单字段,role / id / password 一律忽略
  const { full_name, email, school } = req.body;
  await db.query(
    'UPDATE users SET full_name=?, email=?, school=? WHERE id=?',
    [full_name || null, email || null, school || null, targetId]
  );
  res.json({ success: true, message: 'Updated' });
};

// ═══════════════════════════════════════════════════════════════════════
// COURSES
// ═══════════════════════════════════════════════════════════════════════

// GET /api/v1/courses
exports.listCourses = async (req, res) => {
  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name,
           c.description, c.preview_description, c.is_free,
           u.full_name AS teacher_name,
           MIN(p.price_myr) AS min_price
    FROM   courses c
    LEFT JOIN users         u ON c.teacher_id = u.id
    LEFT JOIN course_pricing p ON p.course_id = c.id AND p.is_active = TRUE
    WHERE  c.is_published = TRUE
    GROUP  BY c.id
    ORDER  BY c.course_code
  `);
  return ok(res, { count: courses.length, courses });
};

// GET /api/v1/courses/:id
exports.getCourse = async (req, res) => {
  const [[course]] = await db.query(`
    SELECT c.*, u.full_name AS teacher_name
    FROM   courses c LEFT JOIN users u ON c.teacher_id = u.id
    WHERE  c.id = ? AND c.is_published = TRUE
  `, [req.params.id]);
  if (!course) return fail(res, 'Course not found', 404);

  const [pricing] = await db.query(
    `SELECT duration, price_myr FROM course_pricing
     WHERE course_id = ? AND is_active = TRUE
     ORDER BY FIELD(duration,'1_month','3_months','5_months','1_year')`,
    [req.params.id]
  );
  return ok(res, { course: { ...course, pricing } });
};

// GET /api/v1/courses/:id/materials
// VULN V-API-2: no subscription check — any authenticated user gets all materials
exports.getCourseMaterials = async (req, res) => {
  const courseId = req.params.id;
  if (req.apiUser.role === 'student') {
    const [[sub]] = await db.query(
      `SELECT id FROM subscriptions WHERE student_id=? AND course_id=? AND status='active' AND expires_at>NOW()`,
      [req.apiUser.id, courseId]
    );
    if (!sub) return res.status(403).json({ success: false, error: 'Subscription required' });
  }
  const [materials] = await db.query(
    'SELECT id, title, file_type FROM materials WHERE course_id=?', [courseId]
  );
  res.json({ success: true, materials });
};

// ═══════════════════════════════════════════════════════════════════════
// GRADES
// ═══════════════════════════════════════════════════════════════════════

// GET /api/v1/grades  — current user's grades
exports.myGrades = async (req, res) => {
  const [grades] = await db.query(`
    SELECT g.id, c.course_code, c.course_name, g.grade, g.remarks, g.updated_at
    FROM   grades  g
    JOIN   courses c ON g.course_id = c.id
    WHERE  g.student_id = ?
    ORDER  BY c.course_code
  `, [req.apiUser.id]);
  return ok(res, { count: grades.length, grades });
};

exports.studentGrades = async (req, res) => {
  const studentId = req.params.studentId;
  // FIX V-API-2
  if (String(req.apiUser.id) !== String(studentId) && req.apiUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  const [grades] = await db.query(
    'SELECT course_id, grade, remarks FROM grades WHERE student_id=?', [studentId]
  );
  res.json({ success: true, grades });
};

// ═══════════════════════════════════════════════════════════════════════
// SUBSCRIPTIONS
// ═══════════════════════════════════════════════════════════════════════

// GET /api/v1/subscriptions
exports.mySubscriptions = async (req, res) => {
  const [subs] = await db.query(`
    SELECT s.id, s.duration, s.starts_at, s.expires_at, s.status,
           c.course_code, c.course_name
    FROM   subscriptions s
    JOIN   courses c ON s.course_id = c.id
    WHERE  s.student_id = ?
    ORDER  BY s.expires_at DESC
  `, [req.apiUser.id]);
  return ok(res, { count: subs.length, subscriptions: subs });
};

exports.createSubscription = async (req, res) => {
  // FIX V-API-3: 忽略客户端传的 status,绝不接受 'active'
  const { course_id, duration } = req.body;
  // 真实系统这里应该先验证付款,lab 里至少不让客户端直接设 active
  const studentId = req.apiUser.id;

  // status 由服务端强制为 pending,需经付款流程才 active
  await db.query(`
    INSERT INTO subscriptions (student_id, course_id, duration, starts_at, expires_at, status)
    VALUES (?, ?, ?, NOW(), NOW(), 'pending')
  `, [studentId, course_id, duration]);
  res.json({ success: true, message: 'Subscription pending payment' });
};

// ═══════════════════════════════════════════════════════════════════════
// PAYMENTS
// ═══════════════════════════════════════════════════════════════════════

// GET /api/v1/payments
exports.myPayments = async (req, res) => {
  const [txns] = await db.query(`
    SELECT t.id, t.transaction_ref, t.amount_myr, t.payment_method,
           t.status, t.created_at, t.paid_at,
           c.course_code, c.course_name, p.title AS promo_title
    FROM   payment_transactions t
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.student_id = ?
    ORDER  BY t.created_at DESC
  `, [req.apiUser.id]);
  return ok(res, { count: txns.length, payments: txns });
};

exports.getPayment = async (req, res) => {
  const [[txn]] = await db.query(
    'SELECT * FROM payment_transactions WHERE transaction_ref=?', [req.params.txnRef]
  );
  if (!txn) return res.status(404).json({ success: false, error: 'Not found' });
  // FIX V-API-2: 验证交易归属
  if (String(txn.student_id) !== String(req.apiUser.id) && req.apiUser.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  res.json({ success: true, transaction: txn });
};