// src/controllers/apiController.js
// REST API v1 handlers — intentional vulnerabilities documented inline

const db       = require('../config/db');
const crypto   = require('crypto');
const { signToken } = require('../middleware/apiAuthMiddleware');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

// ─── Helper: standard JSON response ──────────────────────────────────────────
const ok   = (res, data, status = 200)  => res.status(status).json({ success: true,  ...data });
const fail = (res, error, status = 400) => res.status(status).json({ success: false, error });

// ═══════════════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════════════

// POST /api/v1/auth/login
// VULN V-API-6: no rate limiting
// VULN V-01: same MD5 weak hashing as web login
exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return fail(res, 'username and password required');

  const [[user]] = await db.query(
    `SELECT id, username, full_name, email, role, password
     FROM users WHERE username = ?`,
    [username]
  );

  if (!user || user.password !== md5(password)) {
    return fail(res, 'Invalid credentials', 401);
  }

  // VULN V-API-1: no expiresIn — token never expires
  const token = signToken({
    id:       user.id,
    username: user.username,
    role:     user.role
  });

  return ok(res, {
    token,
    user: {
      id:        user.id,
      username:  user.username,
      full_name: user.full_name,
      email:     user.email,
      role:      user.role
    }
  });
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

// GET /api/v1/users
// VULN V-API-4: returns password hash
// VULN V-API-5: any authenticated role can list all users (not just admin)
exports.listUsers = async (req, res) => {
  const role   = req.query.role   || null;
  const search = req.query.search || null;

  const conditions = [];
  const params     = [];
  if (role)   { conditions.push('role = ?');                      params.push(role); }
  if (search) { conditions.push('(username LIKE ? OR full_name LIKE ?)');
                const like = `%${search}%`;
                params.push(like, like); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // VULN V-API-4: password hash included in response
  const [users] = await db.query(
    `SELECT id, username, full_name, email, role, school,
            password, is_active, created_at
     FROM users ${where} ORDER BY id`,
    params
  );

  return ok(res, { count: users.length, users });
};

// GET /api/v1/users/:id
// VULN V-API-2 BOLA: any authenticated user can fetch any user's details
exports.getUser = async (req, res) => {
  // ✅ Real fix: if (req.apiUser.id !== Number(req.params.id) && req.apiUser.role !== 'admin') return fail(res, 'Forbidden', 403);
  const [[user]] = await db.query(
    `SELECT id, username, full_name, email, role, school,
            password, is_active, created_at
     FROM users WHERE id = ?`,
    [req.params.id]
  );
  if (!user) return fail(res, 'User not found', 404);
  return ok(res, { user });
};

// PUT /api/v1/users/:id
// VULN V-API-3 Mass Assignment: req.body fields written directly to DB.
// Client can set role='admin' and gain privilege escalation.
// ✅ Real fix: whitelist allowed fields: const allowed = { full_name, email, school }
exports.updateUser = async (req, res) => {
  const { full_name, email, school, role, is_active } = req.body;

  // VULN V-API-3: 'role' and 'is_active' accepted from client — privilege escalation possible
  const updates = {};
  if (full_name  !== undefined) updates.full_name  = full_name;
  if (email      !== undefined) updates.email      = email;
  if (school     !== undefined) updates.school     = school;
  if (role       !== undefined) updates.role       = role;        // ← VULN
  if (is_active  !== undefined) updates.is_active  = is_active;  // ← VULN

  if (Object.keys(updates).length === 0) return fail(res, 'No fields to update');

  const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  const values     = [...Object.values(updates), req.params.id];

  await db.query(`UPDATE users SET ${setClauses} WHERE id = ?`, values);

  const [[updated]] = await db.query(
    `SELECT id, username, full_name, email, role, school, is_active FROM users WHERE id = ?`,
    [req.params.id]
  );
  return ok(res, { message: 'User updated', user: updated });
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
  // ✅ Real fix: check subscriptions table for req.apiUser.id + req.params.id
  const [materials] = await db.query(
    `SELECT id, title, description, original_filename, file_size, is_free, created_at
     FROM materials WHERE course_id = ? ORDER BY created_at DESC`,
    [req.params.id]
  );
  return ok(res, { count: materials.length, materials });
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

// GET /api/v1/grades/:studentId
// VULN V-API-2 BOLA: no ownership check
exports.studentGrades = async (req, res) => {
  // ✅ Real fix: verify req.apiUser.id === Number(req.params.studentId) or role === 'admin'/'teacher'
  const [grades] = await db.query(`
    SELECT g.id, c.course_code, c.course_name, g.grade, g.remarks, g.updated_at,
           u.full_name AS student_name, u.username
    FROM   grades  g
    JOIN   courses c ON g.course_id  = c.id
    JOIN   users   u ON g.student_id = u.id
    WHERE  g.student_id = ?
    ORDER  BY c.course_code
  `, [req.params.studentId]);
  return ok(res, { student_id: Number(req.params.studentId), count: grades.length, grades });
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

// POST /api/v1/subscriptions
// VULN V-API-3 Mass Assignment: client can set status='active' directly,
// bypassing payment entirely.
// Example body: { "course_id": 1, "duration": "1_year", "status": "active" }
exports.createSubscription = async (req, res) => {
  const { course_id, duration, status, starts_at, expires_at } = req.body;

  if (!course_id || !duration) return fail(res, 'course_id and duration required');

  const DURATION_DAYS = { '1_month':30, '3_months':90, '5_months':150, '1_year':365 };

  // VULN V-API-3: client controls status — should always be 'pending' until payment confirmed
  const finalStatus = status || 'active';  // ← VULN: accepting 'active' from client
  const now     = starts_at  ? new Date(starts_at)  : new Date();
  const days    = DURATION_DAYS[duration] || 30;
  const expires = expires_at ? new Date(expires_at) : new Date(now.getTime() + days * 86400000);

  const [result] = await db.query(`
    INSERT INTO subscriptions
      (student_id, course_id, duration, starts_at, expires_at, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [req.apiUser.id, course_id, duration, now, expires, finalStatus]);

  return ok(res, {
    message:      'Subscription created',
    subscription: { id: result.insertId, course_id, duration, status: finalStatus, expires_at: expires }
  }, 201);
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

// GET /api/v1/payments/:txnRef
// VULN V-API-2 BOLA: no ownership check — any user can view any transaction
exports.getPayment = async (req, res) => {
  // ✅ Real fix: AND student_id = req.apiUser.id
  const [[txn]] = await db.query(`
    SELECT t.*, c.course_code, c.course_name, p.title AS promo_title,
           u.username AS student_username, u.full_name AS student_name
    FROM   payment_transactions t
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    LEFT JOIN users      u ON t.student_id   = u.id
    WHERE  t.transaction_ref = ?
  `, [req.params.txnRef]);

  if (!txn) return fail(res, 'Transaction not found', 404);
  return ok(res, { payment: txn });
};