const path   = require('path');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db     = require('../config/db');
const he = require('he');

const SALT_ROUNDS = 12;

// Legacy MD5 — kept ONLY to verify old accounts during migration
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

// Verify password — supports both bcrypt (new) and legacy md5 (old),
// and transparently upgrades md5 → bcrypt on successful login.
const verifyAndUpgrade = async (plain, stored, userId) => {
  try {
    if (stored.startsWith('$2')) {
      return await bcrypt.compare(plain, stored);
    }
    if (stored === md5(plain)) {
      const newHash = await bcrypt.hash(plain, SALT_ROUNDS);
      await db.query('UPDATE users SET password=? WHERE id=?', [newHash, userId]);
      return true;
    }
    return false;
  } catch (err) {
    console.error('[verifyAndUpgrade ERROR]', err.message);
    return false;   // fail safe
  }
};

// ─── GET /login ───
const loginPage = (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.sendFile(path.join(__dirname, '../../public/login.html'));
};

// ─── POST /login — parameterized ───
const loginPost = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.redirect('/login?error=1');

  try {
    // FIX #V-01: SQL Authentication Bypass - Parameterized query
    const [rows] = await db.query(
      'SELECT id, username, role, full_name, password FROM users WHERE username = ?',
      [username]
    );
    if (rows.length === 0) return res.redirect('/login?error=1');

    const user = rows[0];
    const ok = await verifyAndUpgrade(password, user.password, user.id);
    if (!ok) return res.redirect('/login?error=1');

    req.session.user = {
      id: user.id, username: user.username,
      role: user.role, full_name: user.full_name
    };
    return res.redirect('/dashboard');

  } catch (err) {
    
    console.error('[LOGIN ERROR]', err.message);
    return res.status(500).send('Internal server error');
  }
};

// ─── GET /register ───
const registerPage = (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.sendFile(path.join(__dirname, '../../public/register.html'));
};

// ─── POST /register — parameterized, bcrypt, role whitelist ───
const registerPost = async (req, res) => {
  const { username, password, email, full_name, role } = req.body;
  const ALLOWED_ROLES = ['student', 'parent', 'teacher'];
  const safeRole = ALLOWED_ROLES.includes(role) ? role : 'student';

  if (!username || !password) {
    return res.status(400).send('Username and password required');
  }
  if (password.length < 6) {
    return res.redirect('/register?error=weak');
  }

  try {
    // FIX #V-12: Weak Password Hashing – Unsalted MD5
    const hashed = await bcrypt.hash(password, SALT_ROUNDS);
    // FIX #V-01: SQL Authentication Bypass - Parameterized INSERT
    await db.query(
      'INSERT INTO users (username, password, email, full_name, role) VALUES (?,?,?,?,?)',
      [username, hashed, email || null, full_name || null, safeRole]
    );
    return res.redirect('/login?registered=1');
  } catch (err) {
    console.error('[REGISTER ERROR]', err.message);
    // duplicate username etc. → generic
    return res.redirect('/register?error=1');
  }
};

// ─── GET /logout ───
const logout = (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
};

// ─── GET /dashboard ───
const dashboard = (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const role = req.session.user.role;
  if (role === 'admin')   return res.redirect('/admin/dashboard');
  if (role === 'teacher') return res.redirect('/teacher/dashboard');
  if (role === 'parent')  return res.redirect('/parent/dashboard');
  return res.redirect('/student/dashboard');
};

// ─── GET /change-password ───  (页面 HTML 见原 Fix_PasswordChange,这里只改 POST)
const changePasswordPage = (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const user = req.session.user;

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ Password changed successfully.</div>`
    : req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';

  const backUrl = {
    admin:   '/admin/dashboard',
    teacher: '/teacher/dashboard',
    parent:  '/parent/dashboard',
    student: '/student/dashboard'
  }[user.role] || '/dashboard';

  res.send(`
  <!DOCTYPE html>
  <html lang="en" data-theme="dark">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Change Password — MyEduConnect</title>
    <link rel="stylesheet" href="/css/theme.css">
    <script src="/js/theme.js"></script>
    <style>
      body { display:flex; align-items:center; justify-content:center;
             min-height:100vh; padding:1.5rem; }
      .wrap { width:100%; max-width:440px; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div style="margin-bottom:1rem">
        <a href="${backUrl}" style="color:var(--text-3);font-size:.83rem;text-decoration:none">
          ← Back to Dashboard
        </a>
      </div>
      <div class="card" style="padding:1.6rem">
        <h2 style="font-family:var(--font-display);font-size:1.1rem;margin-bottom:.3rem">
          Change Password
        </h2>
        <p style="font-size:.82rem;color:var(--text-2);margin-bottom:1.2rem">
          Signed in as <strong>${user.full_name || user.username}</strong> (${user.role})
        </p>
        ${alertMsg}
        <form method="POST" action="/change-password">
          <div class="form-group">
            <label class="form-label">Current Password</label>
            <input class="form-input" type="password" name="current_password" required>
          </div>
          <div class="form-group">
            <label class="form-label">New Password</label>
            <input class="form-input" type="password" name="new_password" required minlength="6">
          </div>
          <div class="form-group">
            <label class="form-label">Confirm New Password</label>
            <input class="form-input" type="password" name="confirm_password" required minlength="6">
          </div>
          <button type="submit" class="btn btn-primary"
                  style="width:100%;padding:.65rem;margin-top:.3rem">
            Update Password
          </button>
        </form>
      </div>
      <div style="text-align:center;margin-top:1rem">
        <button class="theme-toggle" id="themeToggle" title="Toggle theme"></button>
      </div>
    </div>
  </body>
  </html>`);
};

// ─── POST /change-password — bcrypt verify + bcrypt store ───
const changePasswordPost = async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const userId = req.session.user.id;
  const { current_password, new_password, confirm_password } = req.body;

  if (!current_password || !new_password || !confirm_password)
    return res.redirect('/change-password?err=All+fields+required');
  if (new_password !== confirm_password)
    return res.redirect('/change-password?err=Passwords+do+not+match');
  if (new_password.length < 6)
    return res.redirect('/change-password?err=Min+6+characters');

  try {
    const [[row]] = await db.query('SELECT password FROM users WHERE id=?', [userId]);
    const ok = await verifyAndUpgrade(current_password, row.password, userId);
    if (!ok) return res.redirect('/change-password?err=Current+password+incorrect');

    const newHash = await bcrypt.hash(new_password, SALT_ROUNDS);
    await db.query('UPDATE users SET password=? WHERE id=?', [newHash, userId]);
    return res.redirect('/change-password?ok=1');
  } catch (err) {
    console.error('[CHANGE PW]', err.message);
    return res.redirect('/change-password?err=Error');
  }
};

module.exports = {
  loginPage, loginPost, registerPage, registerPost, logout, dashboard,
  changePasswordPage, changePasswordPost
};