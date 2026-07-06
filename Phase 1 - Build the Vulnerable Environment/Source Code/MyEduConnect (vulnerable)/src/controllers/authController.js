// 职责：Login、Register、Logout、Dashboard 的 business logic

const path   = require('path');
const crypto = require('crypto');
const db     = require('../config/db');

// ─── Helper: MD5 hashing ──────────────────────────────────
// INTENTIONAL VULN V-04: MD5 is cryptographically broken.
// Real app: use bcrypt (npm install bcrypt), cost factor >= 12
const md5 = (str) =>
  crypto.createHash('md5').update(str).digest('hex');


// ─── GET /login ────────────────────────────────────────────
const loginPage = (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.sendFile(path.join(__dirname, '../../public/login.html'));
};


// ─── POST /login ──────────────────────────────────────────
const loginPost = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.redirect('/login?error=1');
  }

  // INTENTIONAL VULN V-04: MD5 instead of bcrypt
  const hashedPassword = md5(password);

  // ┌─────────────────────────────────────────────────────────┐
  // │ INTENTIONAL VULN V-01: SQL Injection via concatenation  │
  // │                                                         │
  // │ Attack payload example:                                 │
  // │   username = admin'--                                   │
  // │   → SQL becomes:                                        │
  // │   SELECT * FROM users WHERE username = 'admin'--'       │
  // │   AND password = '...'                                  │
  // │   (-- comments out password check → bypass login!)      │
  // │                                                         │
  // │ REAL FIX: use prepared statement (see below)            │
  // │   const [rows] = await db.query(                        │
  // │     'SELECT * FROM users WHERE username = ?             │
  // │      AND password = ?',                                 │
  // │     [username, hashedPassword]                          │
  // │   );                                                    │
  // └─────────────────────────────────────────────────────────┘
  const sql = `SELECT * FROM users WHERE username = '${username}' AND password = '${hashedPassword}'`;

  try {
    const [rows] = await db.query(sql);

    if (rows.length > 0) {
      const user = rows[0];
      req.session.user = {
        id:        user.id,
        username:  user.username,
        role:      user.role,
        full_name: user.full_name
      };
      return res.redirect('/dashboard');
    } else {
      return res.redirect('/login?error=1');
    }

  } catch (err) {
    // INTENTIONAL VULN V-07: leaks SQL query + error details to browser
    console.error('[LOGIN ERROR]', err.message);
    return res.status(500).json({
      error:   err.message,
      query:   sql,
      details: err.code
    });
  }
};


// ─── GET /register ────────────────────────────────────────
const registerPage = (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.sendFile(path.join(__dirname, '../../public/register.html'));
};


// ─── POST /register ───────────────────────────────────────
const registerPost = async (req, res) => {
  // FIX: added 'role' to destructuring so safeRole can reference it
  const { username, password, email, full_name, role } = req.body;

  // FIX: 'admin' is excluded — only the Admin portal can create admin accounts
  const ALLOWED_ROLES = ['student', 'parent', 'teacher'];
  const safeRole = ALLOWED_ROLES.includes(role) ? role : 'student';

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  // INTENTIONAL VULN V-04: MD5 hashing
  const hashedPassword = md5(password);

  // INTENTIONAL VULN V-01: SQL Injection in INSERT
  // Payload: username = test', 'admin', 'x', 'x', 'admin')--
  // REAL FIX: use prepared statement with [username, hashedPassword, email, full_name, safeRole]
  // FIX: changed hardcoded 'student' → safeRole (student / parent / teacher only)
  const sql = `INSERT INTO users (username, password, email, full_name, role)
               VALUES ('${username}', '${hashedPassword}', '${email}', '${full_name}', '${safeRole}')`;

  try {
    await db.query(sql);
    return res.redirect('/login?registered=1');
  } catch (err) {
    return res.status(500).json({
      error: err.message,  // ← VULN V-07
      query: sql           // ← VULN V-07
    });
  }
};


// ─── GET /logout ──────────────────────────────────────────
const logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error('[LOGOUT]', err.message);
    res.redirect('/login');
  });
};


// ─── GET /dashboard ───────────────────────────────────────
const dashboard = (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const role = req.session.user.role;
  if (role === 'admin')   return res.redirect('/admin/dashboard');
  if (role === 'teacher') return res.redirect('/teacher/dashboard');
  if (role === 'parent')  return res.redirect('/parent/dashboard');
  return res.redirect('/student/dashboard');
};


module.exports = { loginPage, loginPost, registerPage, registerPost, logout, dashboard };