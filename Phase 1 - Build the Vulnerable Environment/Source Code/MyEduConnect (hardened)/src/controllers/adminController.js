// MyEduConnect — Admin Back-Office Portal

const db = require('../config/db');
const he = require('he');

// ─── Sort/Filter Helpers ────────────────────────────────────────────────────
const sortHeader = (label, field, currentParams) => {
  const isActive  = currentParams.sort === field;
  const isAsc     = currentParams.order !== 'desc';
  const nextOrder = isActive && isAsc ? 'desc' : 'asc';
  const arrow     = isActive ? (isAsc ? ' ▲' : ' ▼') : ' ⇅';
  const color     = isActive ? 'var(--gold)' : 'var(--text-3)';
  const params    = { ...currentParams, sort: field, order: nextOrder };
  const qs        = new URLSearchParams(params).toString();
  return `<th class="sortable${isActive ? ' sort-active' : ''}" style="color:${color};padding:0">
    <a href="?${qs}" style="display:block;padding:.6rem .75rem;color:inherit;text-decoration:none">
      ${label}<span style="font-size:.68rem;margin-left:.2rem">${arrow}</span>
    </a>
  </th>`;
};

const parseSortParams = (query, allowedCols, defaultCol) => {
  const sortKey = allowedCols[query.sort] ? query.sort : defaultCol;
  const sortCol = allowedCols[sortKey];
  const order   = query.order === 'desc' ? 'DESC' : 'ASC';
  return { sortKey, sortCol, order };
};

// ─── Auth check ──────────────────────────────────────────────────────────────
const requireAuth = (req, res) => {
  if (!req.session.user) { res.redirect('/login'); return false; }
  // FIX V-03: Ensure only admins can access admin pages
  if (req.session.user.role !== 'admin') { res.status(403).send('Forbidden'); return false; }
  return true;
};

// ─── Shared Layout ───────────────────────────────────────────────────────────
const layout = (title, body, user) => `
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — MyEduConnect Admin</title>
  <link rel="stylesheet" href="/css/theme.css">
  <script src="/js/theme.js"></script>
</head>
<body>
<div class="app-shell">
  <aside class="sidebar">
    <div class="sidebar-brand">
      <span class="logo-text">MyEduConnect</span>
      <span class="logo-sub">Admin Portal</span>
    </div>
    <div class="sidebar-user">
      <div class="user-avatar">${(user.full_name || user.username || 'A').charAt(0).toUpperCase()}</div>
      <div class="user-info">
        <div class="user-name">${user.full_name || user.username}</div>
        <div class="user-role">${user.role}</div>
      </div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Management</div>
      <a href="/admin/dashboard"     class="nav-item"><span class="nav-icon">▦</span> Dashboard</a>
      <a href="/admin/users"         class="nav-item"><span class="nav-icon">👥</span> Users</a>
      <a href="/admin/grades"        class="nav-item"><span class="nav-icon">📊</span> Grades</a>
      <a href="/admin/courses"       class="nav-item"><span class="nav-icon">📚</span> Courses</a>
      <a href="/admin/parents"       class="nav-item"><span class="nav-icon">👨‍👩‍👧</span> Parent Links</a>
      <a href="/admin/announcements" class="nav-item"><span class="nav-icon">📢</span> Announcements</a>
      <a href="/admin/search"        class="nav-item"><span class="nav-icon">🔍</span> Search</a>
      <div class="nav-section-label" style="margin-top:.5rem">Payments</div>
      <a href="/admin/payments" class="nav-item"><span class="nav-icon">💳</span> Payments</a>
      <a href="/admin/pricing"     class="nav-item"><span class="nav-icon">⚙</span> Pricing</a>
      <a href="/admin/promotions"  class="nav-item"><span class="nav-icon">🎁</span> Promotions</a>
      <a href="/admin/import"        class="nav-item"><span class="nav-icon">📥</span> Bulk Import</a>
      <div class="nav-section-label" style="margin-top:.6rem">Portals</div>
      <a href="/teacher/dashboard"   class="nav-item"><span class="nav-icon">👨‍🏫</span> Teacher View</a>
      <a href="/student/dashboard"   class="nav-item"><span class="nav-icon">🎓</span> Student View</a>
    <a href="/change-password" class="nav-item">
  <span class="nav-icon">🔑</span> Change Password
</a>
      </nav>
    <div class="sidebar-footer">
      <a href="/logout" class="nav-item danger"><span class="nav-icon">⬛</span> Logout</a>
    </div>
  </aside>
  <div class="main-content">
    <div class="topbar">
      <span class="topbar-title">${title}</span>
      <div class="topbar-actions">
        <button class="theme-toggle" id="themeToggle" title="Toggle theme"></button>
      </div>
    </div>
    <div class="page-body">${body}</div>
  </div>
</div>
</body></html>`;

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
const dashboard = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const [[{ total_students }]] = await db.query(`SELECT COUNT(*) AS total_students FROM users WHERE role='student'`);
  const [[{ total_teachers }]] = await db.query(`SELECT COUNT(*) AS total_teachers FROM users WHERE role='teacher'`);
  const [[{ total_courses  }]] = await db.query(`SELECT COUNT(*) AS total_courses  FROM courses`);
  const [[{ total_grades   }]] = await db.query(`SELECT COUNT(*) AS total_grades   FROM grades`);
  const [recentUsers]          = await db.query(`SELECT username, role, created_at FROM users ORDER BY id DESC LIMIT 5`);

  const recentRows = recentUsers.map(u => `
    <tr>
      <td>${u.username}</td>
      <td><span class="badge role-${u.role}">${u.role}</span></td>
      <td>${new Date(u.created_at).toLocaleDateString('en-MY')}</td>
    </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Dashboard</h1>
      <p class="page-header-sub">System overview — MyEduConnect Admin</p>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;margin-bottom:2rem" class="animate-list">
    <div class="stat-card">
      <div class="stat-num">${total_students}</div>
      <div class="stat-label">Students</div>
    </div>
    <div class="stat-card">
      <div class="stat-num">${total_teachers}</div>
      <div class="stat-label">Teachers</div>
    </div>
    <div class="stat-card">
      <div class="stat-num">${total_courses}</div>
      <div class="stat-label">Courses</div>
    </div>
    <div class="stat-card">
      <div class="stat-num">${total_grades}</div>
      <div class="stat-label">Grade Records</div>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem">
    <div class="card">
      <div class="section-title">Recent Registrations</div>
      <table class="data-table">
        <tr><th>Username</th><th>Role</th><th>Joined</th></tr>
        ${recentRows}
      </table>
    </div>
    <div class="card">
      <div class="section-title">Quick Actions</div>
      <div style="display:flex;flex-direction:column;gap:.6rem;margin-top:.5rem">
        <a href="/admin/users/new"   class="btn btn-primary">➕ Add New User</a>
        <a href="/admin/courses"     class="btn btn-gold">📚 Manage Courses</a>
        <a href="/admin/announcements" class="btn btn-ghost">📢 Post Announcement</a>
        <a href="/admin/import"      class="btn btn-ghost">📥 Bulk Import CSV</a>
      </div>
    </div>
  </div>`;
  res.send(layout('Dashboard', body, user));
};

// ─── LIST USERS ───────────────────────────────────────────────────────────────
const listUsers = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const q    = req.query.q    || '';
  const role = req.query.role || '';

  const COLS = {
    id:        'u.id',
    username:  'u.username',
    full_name: 'u.full_name',
    email:     'u.email',
    role:      'u.role',
    active:    'u.is_active'
  };
  const { sortKey, sortCol, order } = parseSortParams(req.query, COLS, 'id');

  const conditions = [];
  const params     = [];
  if (q) {
    conditions.push('(u.username LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (role) {
    conditions.push('u.role = ?');
    params.push(role);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [users] = await db.query(
    `SELECT id, username, full_name, email, role, is_active
     FROM users u ${where}
     ORDER BY ${sortCol} ${order}`,
    params
  );

  const updatedMsg = req.query.updated
    ? `<div class="alert alert-success">✅ User updated successfully.</div>`
    : '';

  const filterBar = `
  <form method="GET" action="/admin/users" class="filter-bar">
    <input name="q" value="${q}"
           placeholder="Search username, name, email…"
           class="form-input" style="flex:1;min-width:180px">
    <select name="role" class="form-select" style="width:140px">
      <option value=""  ${!role          ? 'selected':''}>All Roles</option>
      <option value="student" ${role==='student'?'selected':''}>Student</option>
      <option value="teacher" ${role==='teacher'?'selected':''}>Teacher</option>
      <option value="admin"   ${role==='admin'  ?'selected':''}>Admin</option>
      <option value="parent"  ${role==='parent' ?'selected':''}>Parent</option>
    </select>
    <input name="sort"  type="hidden" value="${sortKey}">
    <input name="order" type="hidden" value="${req.query.order || 'asc'}">
    <button class="btn btn-primary" type="submit">Filter</button>
    <a href="/admin/users" class="btn btn-ghost">Clear</a>
  </form>`;

  const p = req.query;

  // Truncate full name if too long
  const truncName = (str) =>
    str && str.length > 20
      ? str.substring(0, 20) + '…'
      : (str || '—');

  // Show only the local part of email (before @), tooltip shows full email
  const formatEmail = (email) => {
    if (!email) return '—';
    const atIdx = email.indexOf('@');
    const local  = atIdx > -1 ? email.substring(0, atIdx) : email;
    return `<span title="${email}" style="cursor:default">${local}…</span>`;
  };

  const rows = users.map(u => `
  <tr>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      #${u.id}
    </td>
    <td style="font-weight:600;white-space:nowrap;
               overflow:hidden;text-overflow:ellipsis">
      ${u.username}
    </td>
    <td style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
        title="${u.full_name || ''}">
      ${truncName(u.full_name)}
    </td>
    <td style="overflow:hidden;text-overflow:ellipsis;
               color:var(--text-2);font-size:.82rem">
      ${formatEmail(u.email)}
    </td>
    <td>
      <span class="badge role-${u.role}">${u.role}</span>
    </td>
    <td>
      ${u.is_active
        ? '<span class="badge badge-success">Active</span>'
        : '<span class="badge badge-danger">Inactive</span>'}
    </td>
    <td style="white-space:nowrap">
      <!-- Equal-width buttons using inline-grid -->
      <div style="display:inline-grid;grid-template-columns:1fr 1fr;gap:.3rem;width:100%">
        <a href="/admin/users/${u.id}/edit"
           class="btn btn-primary"
           style="padding:.25rem 0;font-size:.75rem;
                  text-align:center;justify-content:center">Edit</a>
        <form method="POST" action="/admin/users/${u.id}/delete"
              style="margin:0"
              onsubmit="return confirm('Delete ${u.username}?')">
          <button class="btn btn-danger"
                  type="submit"
                  style="padding:.25rem 0;font-size:.75rem;
                         width:100%;justify-content:center">Delete</button>
        </form>
      </div>
    </td>
  </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">User Management</h1>
      <p class="page-header-sub">
        ${users.length} user(s)
        ${q    ? ` matching <strong>"${q}"</strong>` : ''}
        ${role ? ` · role: <strong>${role}</strong>`  : ''}
      </p>
    </div>
  </div>
  ${updatedMsg}
  ${filterBar}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table" style="table-layout:fixed;width:100%">

      <colgroup>
        <col style="width:48px">   <!-- ID -->
        <col style="width:18%">   <!-- Username -->
        <col style="width:18%">   <!-- Full Name -->
        <col style="width:120px">  <!-- Email: takes remaining flex space -->
        <col style="width:94px">  <!-- Role -->
        <col style="width:86px">  <!-- Status -->
        <col style="width:120px"> <!-- Actions -->
      </colgroup>

      <tr>
        ${sortHeader('ID',        'id',        p)}
        ${sortHeader('Username',  'username',  p)}
        ${sortHeader('Full Name', 'full_name', p)}
        ${sortHeader('Email',     'email',     p)}
        ${sortHeader('Role',      'role',      p)}
        ${sortHeader('Status',    'active',    p)}
        <th>Actions</th>
      </tr>
      ${rows}

    </table>
  </div>`;

  res.send(layout('User Management', body, user));
};

// ─── EDIT USER FORM ───────────────────────────────────────────────────────────
const editUserForm = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!rows[0]) return res.redirect('/admin/users');
  const u = rows[0];
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Edit User</h1>
    <p class="page-header-sub">${u.username}</p></div>
    <a href="/admin/users" class="btn btn-ghost">← Back</a>
  </div>
  <div class="card" style="max-width:520px">
    <form method="POST" action="/admin/users/${u.id}/update">
      <div class="form-group"><label class="form-label">Username (read-only)</label>
        <input class="form-input" value="${u.username}" disabled style="opacity:.5"></div>
      <div class="form-group"><label class="form-label">Full Name</label>
        <input class="form-input" name="full_name" value="${u.full_name||''}"></div>
      <div class="form-group"><label class="form-label">Email</label>
        <input class="form-input" name="email" value="${u.email||''}"></div>
      <div class="form-group"><label class="form-label">School</label>
        <input class="form-input" name="school" value="${u.school||''}"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.8rem">
      <div class="form-group">
  <label class="form-label">Reset Password (optional)</label>
  <input class="form-input" type="password" name="new_password"
         placeholder="Leave blank to keep current password" minlength="6">
  <p style="font-size:.75rem;color:var(--text-3);margin-top:.3rem">
    Only fill this in if you want to reset this user's password.
  </p>
</div>
        <div class="form-group"><label class="form-label">Role</label>
          <select class="form-select" name="role">
            <option value="student" ${u.role==='student'?'selected':''}>student</option>
            <option value="teacher" ${u.role==='teacher'?'selected':''}>teacher</option>
            <option value="parent"  ${u.role==='parent' ?'selected':''}>parent</option>
            <option value="admin"   ${u.role==='admin'  ?'selected':''}>admin</option>
          </select></div>
        <div class="form-group"><label class="form-label">Status</label>
          <select class="form-select" name="is_active">
            <option value="1" ${u.is_active?'selected':''}>Active</option>
            <option value="0" ${!u.is_active?'selected':''}>Disabled</option>
          </select></div>
      </div>
      <div style="display:flex;gap:.6rem;margin-top:.5rem">
        <button class="btn btn-primary" type="submit">Save Changes</button>
        <a href="/admin/users" class="btn btn-ghost">Cancel</a>
      </div>
    </form>
  </div>`;
  res.send(layout(`Edit: ${u.username}`, body, user));
};

const updateUser = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { full_name, email, role, school, is_active, new_password } = req.body;
  await db.query(`UPDATE users SET full_name=?,email=?,school=?,role=?,is_active=? WHERE id=?`, [full_name,email,school,role,is_active,req.params.id]);
  if (new_password && new_password.trim().length >= 6) {
    // FIX V-04: Use bcrypt instead of MD5 for password hashing
    const bcrypt = require('bcrypt');
    const hashed = await bcrypt.hash(new_password.trim(), 12);
    await db.query('UPDATE users SET password=? WHERE id=?', [hashed, req.params.id]);
  }
  res.redirect('/admin/users?updated=1');
};

const deleteUser = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const uid = req.params.id;

  // Nullable references → SET NULL first
  await db.query(`UPDATE grades       SET updated_by = NULL WHERE updated_by = ?`, [uid]);
  await db.query(`UPDATE materials    SET uploaded_by = NULL WHERE uploaded_by = ?`, [uid]);
  await db.query(`UPDATE assignments  SET created_by = NULL WHERE created_by = ?`, [uid]);
  await db.query(`UPDATE submissions  SET graded_by = NULL WHERE graded_by = ?`, [uid]);
  await db.query(`UPDATE announcements SET created_by = NULL WHERE created_by = ?`, [uid]);
  await db.query(`UPDATE payment_transactions SET reviewed_by = NULL WHERE reviewed_by = ?`, [uid]);
  await db.query(`UPDATE promotions   SET created_by = NULL WHERE created_by = ?`, [uid]);

  // Hard-delete child rows where user is the primary actor
  await db.query(`DELETE FROM submissions      WHERE student_id = ?`, [uid]);
  await db.query(`DELETE FROM grades           WHERE student_id = ?`, [uid]);
  await db.query(`DELETE FROM enrollments      WHERE student_id = ?`, [uid]);
  await db.query(`DELETE FROM parent_student   WHERE parent_id = ? OR student_id = ?`, [uid, uid]);
  await db.query(`DELETE FROM subscriptions    WHERE student_id = ?`, [uid]);
  await db.query(`DELETE FROM payment_transactions WHERE student_id = ?`, [uid]);

  // Finally delete the user
  await db.query(`DELETE FROM users WHERE id = ?`, [uid]);
  res.redirect('/admin/users');
};

// ─── LIST GRADES ──────────────────────────────────────────────────────────────
const listGrades = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const q = req.query.q || '';
  const COLS = { student:'u.full_name', username:'u.username', course:'c.course_name', grade:'g.grade', updated_at:'g.updated_at' };
  const { sortKey, sortCol, order } = parseSortParams(req.query, COLS, 'updated_at');
  const conditions = []; const params = [];
  if (q) { conditions.push('(u.full_name LIKE ? OR u.username LIKE ? OR c.course_name LIKE ? OR c.course_code LIKE ?)'); const like=`%${q}%`; params.push(like,like,like,like); }
  const where = conditions.length ? `WHERE ${conditions[0]}` : '';
  const [grades] = await db.query(`SELECT g.id,u.full_name,u.username,c.course_name,c.course_code,g.grade,g.remarks,g.updated_at FROM grades g JOIN users u ON g.student_id=u.id JOIN courses c ON g.course_id=c.id ${where} ORDER BY ${sortCol} ${order}`, params);
  const updatedMsg = req.query.updated ? `<div class="alert alert-success">✅ Grade updated.</div>` : '';
  const filterBar = `
  <form method="GET" action="/admin/grades" class="filter-bar">
    <input name="q" value="${q}" placeholder="Search student, username, course…" class="form-input" style="flex:1">
    <input name="sort" type="hidden" value="${sortKey}">
    <input name="order" type="hidden" value="${req.query.order||'desc'}">
    <button class="btn btn-primary" type="submit">Filter</button>
    <a href="/admin/grades" class="btn btn-ghost">Clear</a>
  </form>`;
  const p = req.query;
  const rows = grades.map(g => {
    const gradeColor = g.grade==null?'var(--text-2)':g.grade>=50?'var(--green)':'var(--danger)';
    return `<tr>
      <td style="font-weight:500">${g.full_name||g.username}</td>
      <td><span class="badge badge-klein" style="font-size:.72rem">${g.course_code}</span> ${g.course_name}</td>
      <td style="font-weight:700;color:${gradeColor}">${g.grade}</td>
      <td style="color:var(--text-2);font-size:.82rem">${g.remarks||'—'}</td>
      <td style="color:var(--text-3);font-family:var(--font-mono);font-size:.77rem">${new Date(g.updated_at).toLocaleDateString('en-MY')}</td>
      <td><a href="/admin/grades/${g.id}/edit" class="btn btn-primary" style="padding:.25rem .6rem;font-size:.76rem">Edit</a></td>
    </tr>`;
  }).join('');
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Grade Management</h1>
    <p class="page-header-sub">${grades.length} record(s)${q?` matching "${q}"`:''}</p></div>
  </div>
  ${updatedMsg}${filterBar}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr>${sortHeader('Student','student',p)}${sortHeader('Course','course',p)}
      ${sortHeader('Grade','grade',p)}<th>Remarks</th>${sortHeader('Updated','updated_at',p)}<th>Action</th></tr>
      ${rows}
    </table>
  </div>`;
  res.send(layout('Grade Management', body, user));
};

const editGradeForm = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const [rows] = await db.query(`SELECT g.*,u.full_name,u.username,c.course_name FROM grades g JOIN users u ON g.student_id=u.id JOIN courses c ON g.course_id=c.id WHERE g.id=?`, [req.params.id]);
  if (!rows[0]) return res.redirect('/admin/grades');
  const g = rows[0];
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Edit Grade</h1>
    <p class="page-header-sub">${g.full_name||g.username} · ${g.course_name}</p></div>
    <a href="/admin/grades" class="btn btn-ghost">← Back</a>
  </div>
  <div class="card" style="max-width:420px">
    <form method="POST" action="/admin/grades/${g.id}/update">
      <div class="form-group"><label class="form-label">Grade (0–100)</label>
        <input class="form-input" type="number" name="grade" value="${g.grade}" min="0" max="100" step="0.5"></div>
      <div class="form-group"><label class="form-label">Remarks</label>
        <input class="form-input" name="remarks" value="${g.remarks||''}"></div>
      <div style="display:flex;gap:.6rem;margin-top:.3rem">
        <button class="btn btn-primary" type="submit">Update Grade</button>
        <a href="/admin/grades" class="btn btn-ghost">Cancel</a>
      </div>
    </form>
  </div>`;
  res.send(layout('Edit Grade', body, user));
};

const updateGrade = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { grade, remarks } = req.body;
  await db.query(`UPDATE grades SET grade=?,remarks=?,updated_by=? WHERE id=?`, [grade,remarks||null,req.session.user.id,req.params.id]);
  res.redirect('/admin/grades?updated=1');
};

// ─── SEARCH (VULN V-01) ───────────────────────────────────────────────────────
const search = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const q = req.query.q || '';
  let results = []; let errorHtml = ''; let resultHtml = '';
  if (q) {
    try {
      // FIX V-01: Parameterized query prevents SQL injection
      const like = `%${q}%`;
      const [rows] = await db.query(
        `SELECT id,username,full_name,email,school,role FROM users
         WHERE role='student' AND (full_name LIKE ? OR username LIKE ?)`,
        [like, like]
      );
      results = rows;
    } catch (err) {
      // FIX V-07: Generic error — do not expose SQL details
      errorHtml = `<div class="alert alert-danger">Search failed. Please try again.</div>`;
    }
  }
  if (results.length > 0) {
    const rows = results.map(u => `<tr>
      <td style="font-family:var(--font-mono);font-size:.78rem;color:var(--text-3)">#${u.id}</td>
      <td style="font-weight:500">${u.username}</td>
      <td>${u.full_name||'—'}</td>
      <td style="color:var(--text-2)">${u.email||'—'}</td>
      <td style="color:var(--text-2)">${u.school||'—'}</td>
      <td><a href="/student/grades?student_id=${u.id}" class="btn btn-primary" style="padding:.25rem .6rem;font-size:.76rem">View Grades</a></td>
    </tr>`).join('');
    resultHtml = `<div class="card" style="padding:0;overflow:hidden;margin-top:1rem">
      <table class="data-table">
        <tr><th>ID</th><th>Username</th><th>Name</th><th>Email</th><th>School</th><th>Action</th></tr>
        ${rows}
      </table>
    </div>`;
  } else if (q && !errorHtml) {
    resultHtml = `<p style="color:var(--text-3);margin-top:1rem">No students found for "<em>${q}</em>".</p>`;
  }
  const body = `
  <div class="page-header"><h1 class="page-header-title">Search Students</h1></div>
  <form method="GET" action="/admin/search" class="filter-bar">
    <input name="q" value="${q}" placeholder="Search by name or username…" class="form-input" style="flex:1">
    <button class="btn btn-primary" type="submit">Search</button>
  </form>
  ${errorHtml}${resultHtml}`;
  res.send(layout('Search Students', body, user));
};

// ─── COURSES ──────────────────────────────────────────────────────────────────
const listCourses = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const q    = req.query.q || '';

  const COLS = {
    code:    'c.course_code',
    name:    'c.course_name',
    teacher: 'u.full_name',
    count:   'student_count'
  };
  const { sortKey, sortCol, order } = parseSortParams(req.query, COLS, 'code');

  const conditions = [];
  const params     = [];
  if (q) {
    conditions.push('(c.course_code LIKE ? OR c.course_name LIKE ? OR u.full_name LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  const having = conditions.length ? `HAVING ${conditions[0]}` : '';

  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name,
           u.full_name AS teacher_name,
           COUNT(DISTINCT e.student_id) AS student_count
    FROM   courses c
    LEFT JOIN users       u ON c.teacher_id = u.id
    LEFT JOIN enrollments e ON e.course_id  = c.id
    GROUP  BY c.id
    ${having}
    ORDER  BY ${sortCol} ${order}
  `, params);

  const [teachers] = await db.query(
    `SELECT id, full_name, username
     FROM users WHERE role IN ('teacher','admin')
     ORDER BY full_name`
  );
  const teacherOptions = teachers.map(t =>
    `<option value="${t.id}">${t.full_name || t.username}</option>`
  ).join('');

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>`
    : '';

  const filterBar = `
  <form method="GET" action="/admin/courses" class="filter-bar">
    <input name="q" value="${q}"
           placeholder="Search code, name, teacher…"
           class="form-input" style="flex:1">
    <input name="sort"  type="hidden" value="${sortKey}">
    <input name="order" type="hidden" value="${req.query.order || 'asc'}">
    <button class="btn btn-primary" type="submit">Filter</button>
    <a href="/admin/courses" class="btn btn-ghost">Clear</a>
  </form>`;

  const p = req.query;

  const rows = courses.map(c => `
  <tr>
    <td>
      <span class="badge badge-klein">${c.course_code}</span>
    </td>
    <td style="font-weight:500">${c.course_name}</td>
    <td style="color:var(--gold)">${c.teacher_name || '—'}</td>
    <td>
      <span class="badge badge-silver">${c.student_count} students</span>
    </td>
    <td style="white-space:nowrap">
      <a href="/admin/courses/${c.id}/edit"
         class="btn btn-primary"
         style="padding:.25rem .65rem;font-size:.76rem">Edit</a>
      <a href="/admin/courses/${c.id}/enrollments"
         class="btn btn-gold"
         style="padding:.25rem .65rem;font-size:.76rem;margin-left:.5rem">Students</a>
      <form method="POST" action="/admin/courses/${c.id}/delete"
            style="display:inline;margin-left:.5rem"
            onsubmit="return confirm('Delete ${c.course_code}?')">
        <button class="btn btn-danger"
                style="padding:.25rem .65rem;font-size:.76rem">Delete</button>
      </form>
    </td>
  </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Course Management</h1>
      <p class="page-header-sub">
        ${courses.length} course(s)
        ${q ? ` matching <strong>"${q}"</strong>` : ''}
      </p>
    </div>
  </div>
  ${alertMsg}

  <div class="card" style="margin-bottom:1rem">
    <div class="section-title">Add New Course</div>
    <form method="POST" action="/admin/courses/create"
          style="display:grid;grid-template-columns:1fr 2fr 1fr auto;
                 gap:.6rem;align-items:end;margin-top:.5rem">
      <div>
        <label class="form-label">Code</label>
        <input class="form-input" name="course_code" required placeholder="e.g. BM102">
      </div>
      <div>
        <label class="form-label">Name</label>
        <input class="form-input" name="course_name" required placeholder="Course name">
      </div>
      <div>
        <label class="form-label">Teacher</label>
        <select class="form-select" name="teacher_id">
          <option value="">— Unassigned —</option>
          ${teacherOptions}
        </select>
      </div>
      <button class="btn btn-success" type="submit">Create</button>
    </form>
  </div>

  ${filterBar}

  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr>
        ${sortHeader('Code',     'code',    p)}
        ${sortHeader('Name',     'name',    p)}
        ${sortHeader('Teacher',  'teacher', p)}
        ${sortHeader('Students', 'count',   p)}
        <th>Actions</th>
      </tr>
      ${rows}
    </table>
  </div>`;

  res.send(layout('Course Management', body, user));
};

const createCourse = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { course_code, course_name, teacher_id } = req.body;
  await db.query('INSERT INTO courses (course_code,course_name,teacher_id) VALUES (?,?,?)', [course_code,course_name,teacher_id||null]);
  res.redirect('/admin/courses?ok=Course+created');
};

const editCourseForm = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const [[course]] = await db.query('SELECT * FROM courses WHERE id=?', [req.params.id]);
  if (!course) return res.redirect('/admin/courses');
  const [teachers] = await db.query(`SELECT id,full_name,username FROM users WHERE role IN ('teacher','admin') ORDER BY full_name`);
  const teacherOpts = teachers.map(t => `<option value="${t.id}" ${t.id===course.teacher_id?'selected':''}>${t.full_name||t.username}</option>`).join('');
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Edit Course</h1><p class="page-header-sub">${course.course_code}</p></div>
    <a href="/admin/courses" class="btn btn-ghost">← Back</a>
  </div>
  <div class="card" style="max-width:500px">
    <form method="POST" action="/admin/courses/${course.id}/update">
      <div class="form-group"><label class="form-label">Course Code</label><input class="form-input" name="course_code" value="${course.course_code}" required></div>
      <div class="form-group"><label class="form-label">Course Name</label><input class="form-input" name="course_name" value="${course.course_name}" required></div>
      <div class="form-group"><label class="form-label">Description</label><textarea class="form-textarea" name="description">${course.description||''}</textarea></div>
      <div class="form-group"><label class="form-label">Teacher</label>
        <select class="form-select" name="teacher_id"><option value="">Unassigned</option>${teacherOpts}</select></div>
      <div style="display:flex;gap:.6rem;margin-top:.3rem">
        <button class="btn btn-primary" type="submit">Save</button>
        <a href="/admin/courses" class="btn btn-ghost">Cancel</a>
      </div>
    </form>
  </div>`;
  res.send(layout(`Edit: ${course.course_code}`, body, user));
};

const updateCourse = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { course_code, course_name, description, teacher_id } = req.body;
  await db.query('UPDATE courses SET course_code=?,course_name=?,description=?,teacher_id=? WHERE id=?', [course_code,course_name,description||null,teacher_id||null,req.params.id]);
  res.redirect('/admin/courses?ok=Course+updated');
};

const deleteCourse = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const cid = req.params.id;

  // Delete submissions that belong to assignments of this course
  await db.query(`
    DELETE s FROM submissions s
    JOIN assignments a ON s.assignment_id = a.id
    WHERE a.course_id = ?
  `, [cid]);

  // Delete child records in dependency order
  await db.query(`DELETE FROM assignments WHERE course_id = ?`, [cid]);
  await db.query(`DELETE FROM materials   WHERE course_id = ?`, [cid]);
  await db.query(`DELETE FROM grades      WHERE course_id = ?`, [cid]);
  await db.query(`DELETE FROM enrollments WHERE course_id = ?`, [cid]);

  // These have ON DELETE CASCADE / SET NULL in FK, but explicit is safer
  await db.query(`DELETE FROM course_pricing    WHERE course_id = ?`, [cid]);
  await db.query(`DELETE FROM promotion_courses WHERE course_id = ?`, [cid]);
  await db.query(`DELETE FROM subscriptions     WHERE course_id = ?`, [cid]);
  await db.query(`UPDATE payment_transactions   SET course_id = NULL WHERE course_id = ?`, [cid]);

  // Finally delete the course
  await db.query(`DELETE FROM courses WHERE id = ?`, [cid]);
  res.redirect('/admin/courses?ok=Course+deleted');
};

const manageEnrollments = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const courseId = req.params.id;
  const [[course]] = await db.query('SELECT * FROM courses WHERE id=?', [courseId]);
  if (!course) return res.redirect('/admin/courses');
  const [enrolled] = await db.query(`SELECT u.id,u.username,u.full_name FROM enrollments e JOIN users u ON e.student_id=u.id WHERE e.course_id=? ORDER BY u.full_name`, [courseId]);
  const enrolledIds = enrolled.map(s => s.id);
  const [available] = await db.query(`SELECT id,username,full_name FROM users WHERE role='student' ORDER BY full_name`);
  const notEnrolled = available.filter(s => !enrolledIds.includes(s.id));
  const alertMsg = req.query.ok ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';
  const enrolledRows = enrolled.map(s => `<tr>
    <td style="font-weight:500">${s.full_name||s.username}</td>
    <td style="color:var(--text-3);font-family:var(--font-mono);font-size:.8rem">${s.username}</td>
    <td><form method="POST" action="/admin/courses/${courseId}/unenroll/${s.id}" style="display:inline" onsubmit="return confirm('Remove?')">
      <button class="btn btn-danger" style="padding:.22rem .55rem;font-size:.74rem">Remove</button>
    </form></td>
  </tr>`).join('');
  const studentOptions = notEnrolled.map(s => `<option value="${s.id}">${s.full_name||s.username} (${s.username})</option>`).join('');
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Enrollments</h1>
    <p class="page-header-sub">${course.course_code} — ${course.course_name}</p></div>
    <a href="/admin/courses" class="btn btn-ghost">← Back</a>
  </div>
  ${alertMsg}
  ${notEnrolled.length > 0 ? `
  <div class="card" style="margin-bottom:1rem">
    <form method="POST" action="/admin/courses/${courseId}/enroll" style="display:flex;gap:.6rem;align-items:flex-end">
      <div class="form-group" style="flex:1;margin:0">
        <label class="form-label">Enroll Student</label>
        <select class="form-select" name="student_id">${studentOptions}</select>
      </div>
      <button class="btn btn-success" type="submit">Enroll</button>
    </form>
  </div>` : `<p style="color:var(--text-3);margin-bottom:1rem">All students are enrolled.</p>`}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Name</th><th>Username</th><th>Action</th></tr>
      ${enrolled.length ? enrolledRows : '<tr><td colspan="3" style="color:var(--text-3)">No students enrolled.</td></tr>'}
    </table>
  </div>`;
  res.send(layout(`Enrollments: ${course.course_code}`, body, user));
};

const addEnrollment = async (req, res) => {
  if (!requireAuth(req, res)) return;
  try { await db.query('INSERT INTO enrollments (student_id,course_id) VALUES (?,?)', [req.body.student_id,req.params.id]); } catch(e){}
  res.redirect(`/admin/courses/${req.params.id}/enrollments?ok=Student+enrolled`);
};

const removeEnrollment = async (req, res) => {
  if (!requireAuth(req, res)) return;
  await db.query('DELETE FROM enrollments WHERE course_id=? AND student_id=?', [req.params.id,req.params.uid]);
  res.redirect(`/admin/courses/${req.params.id}/enrollments?ok=Student+removed`);
};

// ─── PARENT LINKS ─────────────────────────────────────────────────────────────
const listParentLinks = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const q = req.query.q || '';
  const COLS = { parent:'p.full_name', student:'s.full_name', relationship:'ps.relationship' };
  const { sortKey, sortCol, order } = parseSortParams(req.query, COLS, 'parent');
  const conditions = []; const params = [];
  if (q) { conditions.push('(p.full_name LIKE ? OR p.username LIKE ? OR s.full_name LIKE ? OR s.username LIKE ?)'); const like=`%${q}%`; params.push(like,like,like,like); }
  const where = conditions.length ? `WHERE ${conditions[0]}` : '';
  const [links] = await db.query(`SELECT ps.id,ps.relationship,p.username AS parent_username,p.full_name AS parent_name,s.username AS student_username,s.full_name AS student_name FROM parent_student ps JOIN users p ON ps.parent_id=p.id JOIN users s ON ps.student_id=s.id ${where} ORDER BY ${sortCol} ${order}`, params);
  const [parents]  = await db.query(`SELECT id,username,full_name FROM users WHERE role='parent' ORDER BY full_name`);
  const [students] = await db.query(`SELECT id,username,full_name FROM users WHERE role='student' ORDER BY full_name`);
  const alertMsg = req.query.ok ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';
  const filterBar = `
  <form method="GET" action="/admin/parents" class="filter-bar">
    <input name="q" value="${q}" placeholder="Search parent or student…" class="form-input" style="flex:1">
    <input name="sort" type="hidden" value="${sortKey}">
    <input name="order" type="hidden" value="${req.query.order||'asc'}">
    <button class="btn btn-primary" type="submit">Filter</button>
    <a href="/admin/parents" class="btn btn-ghost">Clear</a>
  </form>`;
  const p = req.query;
  const parentOpts  = parents.map(p2  => `<option value="${p2.id}">${p2.full_name||p2.username}</option>`).join('');
  const studentOpts = students.map(s2 => `<option value="${s2.id}">${s2.full_name||s2.username}</option>`).join('');
  const rows = links.map(l => `<tr>
    <td style="font-weight:500">${l.parent_name||l.parent_username}</td>
    <td style="font-weight:500">${l.student_name||l.student_username}</td>
    <td><span class="badge badge-silver">${l.relationship}</span></td>
    <td><form method="POST" action="/admin/parents/unlink/${l.id}" style="display:inline" onsubmit="return confirm('Remove link?')">
      <button class="btn btn-danger" style="padding:.22rem .55rem;font-size:.74rem">Unlink</button>
    </form></td>
  </tr>`).join('');
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Parent-Student Links</h1>
    <p class="page-header-sub">${links.length} link(s)${q?` matching "${q}"`:''}</p></div>
  </div>
  ${alertMsg}
  <div class="card" style="margin-bottom:1rem">
    <div class="section-title">New Link</div>
    <form method="POST" action="/admin/parents/link" style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:.6rem;align-items:end;margin-top:.5rem">
      <div><label class="form-label">Parent</label><select class="form-select" name="parent_id">${parentOpts}</select></div>
      <div><label class="form-label">Student</label><select class="form-select" name="student_id">${studentOpts}</select></div>
      <div><label class="form-label">Relationship</label><input class="form-input" name="relationship" placeholder="Father / Mother" required></div>
      <button class="btn btn-success" type="submit">Link</button>
    </form>
  </div>
  ${filterBar}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr>${sortHeader('Parent','parent',p)}${sortHeader('Student','student',p)}${sortHeader('Relationship','relationship',p)}<th>Action</th></tr>
      ${links.length ? rows : '<tr><td colspan="4" style="color:var(--text-3)">No links.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('Parent-Student Links', body, user));
};

const addParentLink = async (req, res) => {
  if (!requireAuth(req, res)) return;
  try { await db.query('INSERT INTO parent_student (parent_id,student_id,relationship) VALUES (?,?,?)', [req.body.parent_id,req.body.student_id,req.body.relationship]); } catch(e){}
  res.redirect('/admin/parents?ok=Link+created');
};

const removeParentLink = async (req, res) => {
  if (!requireAuth(req, res)) return;
  await db.query('DELETE FROM parent_student WHERE id=?', [req.params.id]);
  res.redirect('/admin/parents?ok=Link+removed');
};

// ─── ANNOUNCEMENTS ────────────────────────────────────────────────────────────
const listAnnouncements = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const [announcements] = await db.query(`SELECT a.*,u.username AS created_by_name FROM announcements a JOIN users u ON a.created_by=u.id ORDER BY a.created_at DESC`);
  const alertMsg = req.query.ok ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';
  const targetBadgeMap = { all:'badge-silver', student:'badge-success', teacher:'badge-klein', parent:'badge-gold' };
  const rows = announcements.map(a => `<tr>
    <td style="font-weight:500">${a.title}</td>
    <td style="color:var(--text-2);font-size:.8rem;max-width:260px">${a.content.substring(0,80)}${a.content.length>80?'…':''}</td>
    <td><span class="badge ${targetBadgeMap[a.target_role]||'badge-silver'}">${a.target_role}</span></td>
    <td style="color:var(--text-3);font-family:var(--font-mono);font-size:.77rem">${a.created_by_name}</td>
    <td style="color:var(--text-3);font-family:var(--font-mono);font-size:.77rem">${new Date(a.created_at).toLocaleDateString('en-MY')}</td>
    <td><form method="POST" action="/admin/announcements/${a.id}/delete" style="display:inline" onsubmit="return confirm('Delete?')">
      <button class="btn btn-danger" style="padding:.22rem .55rem;font-size:.74rem">Delete</button>
    </form></td>
  </tr>`).join('');
  const body = `
  <div class="page-header"><h1 class="page-header-title">Announcements</h1></div>
  ${alertMsg}
  <div class="card" style="margin-bottom:1rem">
    <div class="section-title">📢 New Announcement </div>
    <form method="POST" action="/admin/announcements/create" style="margin-top:.5rem">
      <div class="form-group"><label class="form-label">Title</label><input class="form-input" name="title" required></div>
      <div class="form-group"><label class="form-label">Content (HTML allowed)</label>
        <textarea class="form-textarea" name="content" required placeholder="Type content…"></textarea></div>
      <div style="display:flex;gap:.6rem;align-items:flex-end">
        <div class="form-group" style="margin:0;flex:1"><label class="form-label">Target</label>
          <select class="form-select" name="target_role">
            <option value="all">Everyone</option>
            <option value="student">Students only</option>
            <option value="teacher">Teachers only</option>
            <option value="parent">Parents only</option>
          </select></div>
        <button class="btn btn-primary" type="submit">Publish</button>
      </div>
    </form>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Title</th><th>Preview</th><th>Target</th><th>By</th><th>Date</th><th>Action</th></tr>
      ${announcements.length ? rows : '<tr><td colspan="6" style="color:var(--text-3)">No announcements.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('Announcements', body, user));
};

const createAnnouncement = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { title, content, target_role } = req.body;
  await db.query(`INSERT INTO announcements (title,content,target_role,created_by) VALUES (?,?,?,?)`, [title,content,target_role||'all',req.session.user.id]);
  res.redirect('/admin/announcements?ok=Announcement+published');
};

const deleteAnnouncement = async (req, res) => {
  if (!requireAuth(req, res)) return;
  await db.query('DELETE FROM announcements WHERE id=?', [req.params.id]);
  res.redirect('/admin/announcements?ok=Announcement+deleted');
};

// ─── BULK IMPORT ──────────────────────────────────────────────────────────────
const importPage = (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;

  const resultsHtml = req.query.results ? `
    <div class="card"
         style="font-family:var(--font-mono);font-size:.8rem;
                white-space:pre-wrap;color:var(--text-2);
                margin-bottom:1rem;line-height:1.7">
      ${decodeURIComponent(req.query.results)}
    </div>` : '';

  const body = `
  <div class="page-header">
    <h1 class="page-header-title">Bulk Import (CSV)</h1>
  </div>
  ${resultsHtml}

  <!-- CSS subgrid trick: use display:contents inside each card
       so the outer grid rows align between the two columns -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;
              align-items:start">

    <!-- ── Import Users ── -->
    <div class="card" style="display:flex;flex-direction:column;gap:.9rem">

      <div class="section-title" style="margin:0">
        👥 Import Users
      </div>

      <p style="font-family:var(--font-mono);font-size:.78rem;
                color:var(--text-3);margin:0;line-height:1.6">
        CSV header:<br>
        <strong style="color:var(--text-2)">username, password, email,
        full_name, role, school</strong>
      </p>

      <form method="POST" action="/admin/import/users"
            enctype="multipart/form-data"
            style="display:flex;flex-direction:column;gap:.7rem">
        <input type="file" name="file" accept=".csv" required
               class="form-input" style="padding:.35rem .7rem">
        <button class="btn btn-primary" type="submit"
                style="width:100%;padding:.6rem">
          Import Users
        </button>
      </form>

    </div>

    <!-- ── Import Enrollments ── -->
    <div class="card" style="display:flex;flex-direction:column;gap:.9rem">

      <div class="section-title" style="margin:0">
        📚 Import Enrollments
      </div>

      <p style="font-family:var(--font-mono);font-size:.78rem;
                color:var(--text-3);margin:0;line-height:1.6">
        CSV header:<br>
        <strong style="color:var(--text-2)">username, course_code</strong>
      </p>

      <form method="POST" action="/admin/import/enrollments"
            enctype="multipart/form-data"
            style="display:flex;flex-direction:column;gap:.7rem">
        <input type="file" name="file" accept=".csv" required
               class="form-input" style="padding:.35rem .7rem">
        <button class="btn btn-success" type="submit"
                style="width:100%;padding:.6rem">
          Import Enrollments
        </button>
      </form>

    </div>

  </div>`;

  res.send(layout('Bulk Import', body, user));
};

const importUsers = async (req, res) => {
  if (!requireAuth(req, res)) return;
  if (!req.file) return res.redirect('/admin/import?results=No+file+uploaded');

  const bcrypt = require('bcrypt');          // FIX V-04
  const { parse } = require('csv-parse/sync');

  const csvContent = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
  let records;
  try {
    records = parse(csvContent, {
      columns: true, skip_empty_lines: true,
      trim: true, relax_column_count: true
    });
  } catch (err) {
    return res.redirect(
      `/admin/import?results=${encodeURIComponent('CSV Parse Error: ' + err.message)}`
    );
  }

  if (!records.length)
    return res.redirect(`/admin/import?results=${encodeURIComponent('CSV is empty.')}`);

  const log = [
    `Detected ${records.length} row(s). Columns: [${Object.keys(records[0]).join(', ')}]`,
    '─────────────────────────────────────────'
  ];

  // FIX V-03f: 'admin' removed from whitelist — only CSV can create student/teacher/parent
  const ALLOWED_ROLES = ['student', 'teacher', 'parent'];

  let ok = 0, skip = 0;

  for (const row of records) {
    if (!row.username || !row.password) {
      skip++;
      log.push(`❌ Skipped — missing username or password: ${JSON.stringify(row)}`);
      continue;
    }
    try {
      // FIX V-04: bcrypt instead of MD5
      const hashed = await bcrypt.hash(row.password, 12);

      // FIX V-03f: if CSV says admin, force to 'student'
      const safeRole = ALLOWED_ROLES.includes(row.role) ? row.role : 'student';
      if (!ALLOWED_ROLES.includes(row.role)) {
        log.push(`⚠ ${row.username}: role '${row.role}' not permitted, defaulted to 'student'`);
      }

      await db.query(
        `INSERT INTO users (username, password, email, full_name, role, school)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           email=VALUES(email), full_name=VALUES(full_name),
           role=VALUES(role), school=VALUES(school)`,
        [row.username, hashed, row.email || null,
         row.full_name || null, safeRole, row.school || null]
      );
      ok++;
      log.push(`✅ ${row.username} — role: ${safeRole}`);
    } catch (e) {
      skip++;
      log.push(`❌ ${row.username} — DB error: ${e.message}`);
    }
  }

  res.redirect(
    `/admin/import?results=${encodeURIComponent(
      [`Import complete: ${ok} created/updated, ${skip} skipped`, '', ...log].join('\n')
    )}`
  );
};

const importEnrollments = async (req, res) => {
  if (!requireAuth(req, res)) return;
  if (!req.file) return res.redirect('/admin/import?results=No+file+uploaded');
  const { parse } = require('csv-parse/sync');
  const csvContent = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
  let records;
  try { records = parse(csvContent, { columns:true, skip_empty_lines:true, trim:true, relax_column_count:true }); }
  catch(err) { return res.redirect(`/admin/import?results=${encodeURIComponent('CSV Parse Error: ' + err.message)}`); }
  let ok=0, skip=0; const log=[];
  if (records.length > 0) { log.push(`Detected ${records.length} row(s).`); log.push('─────────────────────────────────────────'); }
  for (const row of records) {
    if (!row.username || !row.course_code) { skip++; log.push(`❌ Skipped: ${JSON.stringify(row)}`); continue; }
    try {
      const [[u]] = await db.query('SELECT id FROM users   WHERE username    = ?', [row.username]);
      const [[c]] = await db.query('SELECT id FROM courses WHERE course_code = ?', [row.course_code]);
      if (!u) { skip++; log.push(`❌ ${row.username}: user not found`); continue; }
      if (!c) { skip++; log.push(`❌ ${row.course_code}: course not found`); continue; }
      await db.query('INSERT IGNORE INTO enrollments (student_id,course_id) VALUES (?,?)', [u.id,c.id]);
      ok++; log.push(`✅ ${row.username} → ${row.course_code}`);
    } catch(e) { skip++; log.push(`❌ ${row.username}: ${e.message}`); }
  }
  res.redirect(`/admin/import?results=${encodeURIComponent([`Enrollments: ${ok} created, ${skip} skipped`,'', ...log].join('\n'))}`);
};

// ─── ADMIN PAYMENT MANAGEMENT ────────────────────────────────────────────────
const listPayments = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user   = req.session.user;
  const status = req.query.status || '';
  const q      = req.query.q      || '';

  const conditions = [];
  const params     = [];
  if (status) { conditions.push('t.status = ?'); params.push(status); }
  if (q) {
    conditions.push('(u.username LIKE ? OR u.full_name LIKE ? OR t.transaction_ref LIKE ?)');
    const like = `%${q}%`; params.push(like, like, like);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [txns] = await db.query(`
    SELECT t.*,
           u.username, u.full_name,
           c.course_code, c.course_name,
           p.title AS promo_title
    FROM   payment_transactions t
    JOIN   users u        ON t.student_id    = u.id
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    ${where}
    ORDER  BY t.created_at DESC
  `, params);

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';

  const { DURATION_LABELS } = require('./catalogController');
  const SC = { paid:'var(--green)', receipt_uploaded:'var(--warn)',
               pending:'var(--text-3)', rejected:'var(--danger)' };
  const SL = { paid:'Paid', receipt_uploaded:'Pending Review',
               pending:'Pending', rejected:'Rejected' };

  const filterBar = `
  <form method="GET" action="/admin/payments" class="filter-bar">
    <input name="q" value="${q}" placeholder="Search ref, student name, username…"
           class="form-input" style="flex:1">
    <select name="status" class="form-select" style="width:160px">
      <option value=""                ${!status                   ?'selected':''}>All Statuses</option>
      <option value="paid"            ${status==='paid'           ?'selected':''}>Paid</option>
      <option value="receipt_uploaded"${status==='receipt_uploaded'?'selected':''}>Pending Review</option>
      <option value="rejected"        ${status==='rejected'       ?'selected':''}>Rejected</option>
    </select>
    <button class="btn btn-primary" type="submit">Filter</button>
    <a href="/admin/payments" class="btn btn-ghost">Clear</a>
  </form>`;

  const rows = txns.map(t => `
  <tr>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      ${t.transaction_ref}</td>
    <td style="font-weight:500">${t.full_name||t.username}</td>
    <td>${t.course_name
      ? `<span class="badge badge-klein" style="margin-right:.3rem">${t.course_code}</span>${t.course_name}`
      : (t.promo_title||'—')}</td>
    <td>${DURATION_LABELS[t.duration]||t.duration}</td>
    <td style="font-weight:700;color:var(--gold)">RM ${Number(t.amount_myr).toFixed(2)}</td>
    <td>${t.payment_method==='card'?'💳 Card':'🏦 Bank'}</td>
    <td><span style="color:${SC[t.status]||'var(--text-3)'};font-weight:600">
      ${SL[t.status]||t.status}</span></td>
    <td style="white-space:nowrap">
      ${t.status === 'receipt_uploaded' ? `
        <a href="/admin/payments/${t.id}/review"
           class="btn btn-gold" style="padding:.22rem .55rem;font-size:.74rem">Review</a>` : ''}
      ${t.receipt_filename ? `
        <a href="/admin/payments/${t.id}/receipt"
           class="btn btn-ghost" style="padding:.22rem .55rem;font-size:.74rem;margin-left:.3rem"
           target="_blank">Receipt</a>` : ''}
    </td>
  </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Payment Management</h1>
      <p class="page-header-sub">${txns.length} transaction(s)
        ${status ? ` · status: <strong>${SL[status]||status}</strong>` : ''}
      </p>
    </div>
    <a href="/admin/pricing" class="btn btn-gold"
        style="padding:.35rem .9rem;font-size:.82rem">⚙ Manage Pricing</a>
  </div>
  ${alertMsg}
  ${filterBar}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Ref</th><th>Student</th><th>Item</th><th>Duration</th>
          <th>Amount</th><th>Method</th><th>Status</th><th>Actions</th></tr>
      ${rows.length ? rows
        : '<tr><td colspan="8" style="color:var(--text-3)">No transactions.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('Payment Management', body, user));
};

// ─── REVIEW BANK TRANSFER ─────────────────────────────────────────────────────
const reviewPayment = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user  = req.session.user;
  const [[txn]] = await db.query(`
    SELECT t.*, u.username, u.full_name, c.course_name, p.title AS promo_title
    FROM   payment_transactions t
    JOIN   users u ON t.student_id = u.id
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.id = ?
  `, [req.params.id]);
  if (!txn) return res.redirect('/admin/payments');

  const { DURATION_LABELS } = require('./catalogController');
  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Review Payment</h1>
      <p class="page-header-sub">${txn.transaction_ref}</p>
    </div>
    <a href="/admin/payments" class="btn btn-ghost">← Back</a>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;align-items:start">
    <div class="card" style="padding:1.3rem">
      <div class="section-title">Transaction Details</div>
      <div style="display:flex;flex-direction:column;gap:.4rem;font-size:.85rem;margin-top:.6rem">
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-3)">Student</span>
          <span style="font-weight:500">${txn.full_name||txn.username}</span></div>
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-3)">Item</span>
          <span>${txn.course_name || txn.promo_title || '—'}</span></div>
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-3)">Duration</span>
          <span>${DURATION_LABELS[txn.duration]||txn.duration}</span></div>
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-3)">Bank</span>
          <span>${txn.bank_name||'—'}</span></div>
        <div style="display:flex;justify-content:space-between">
          <span style="color:var(--text-3)">Receipt</span>
          <span style="font-size:.8rem">${txn.receipt_original||'—'}</span></div>
        <div style="display:flex;justify-content:space-between;
                    border-top:1px solid var(--border);padding-top:.4rem;margin-top:.2rem">
          <span style="color:var(--text-3)">Amount Claimed</span>
          <span style="font-weight:700;color:var(--gold);font-size:1rem">
            RM ${Number(txn.amount_myr).toFixed(2)}</span></div>
      </div>
      ${txn.receipt_filename ? `
  <div style="margin-top:1rem;display:flex;gap:.6rem">
    <a href="/admin/payments/${txn.id}/receipt"
       class="btn btn-primary" style="flex:1;justify-content:center"
       target="_blank">👁 Preview Receipt</a>
    <a href="/admin/payments/${txn.id}/receipt?download=1"
       class="btn btn-ghost" style="flex:1;justify-content:center">
      ⬇ Download
    </a>
  </div>` : ''}
    </div>
    <div>
      <div class="card" style="padding:1.2rem;margin-bottom:.8rem;
                                border-top:3px solid var(--green)">
        <div style="font-weight:600;color:var(--green);margin-bottom:.7rem">
          ✅ Approve Payment
        </div>
        <p style="font-size:.83rem;color:var(--text-2);margin-bottom:.8rem">
          This will mark the payment as paid and immediately activate
          the student's course subscription.
        </p>
        <form method="POST" action="/admin/payments/${txn.id}/approve">
          <button class="btn btn-success" type="submit"
                  style="width:100%;padding:.55rem">
            Approve & Activate Access
          </button>
        </form>
      </div>
      <div class="card" style="padding:1.2rem;border-top:3px solid var(--danger)">
        <div style="font-weight:600;color:var(--danger);margin-bottom:.7rem">
          ❌ Reject Payment
        </div>
        <form method="POST" action="/admin/payments/${txn.id}/reject">
          <div class="form-group">
            <label class="form-label">Rejection Reason (shown to student)</label>
            <textarea class="form-textarea" name="rejection_reason" required
                      style="min-height:70px"
                      placeholder="e.g. Receipt amount does not match, unclear image…"></textarea>
          </div>
          <button class="btn btn-danger" type="submit"
                  style="width:100%;padding:.55rem">Reject</button>
        </form>
      </div>
    </div>
  </div>`;
  res.send(layout(`Review: ${txn.transaction_ref}`, body, user));
};

// ─── APPROVE PAYMENT ──────────────────────────────────────────────────────────
const approvePayment = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const [[txn]] = await db.query(
    'SELECT * FROM payment_transactions WHERE id = ?', [req.params.id]
  );
  if (!txn || txn.status !== 'receipt_uploaded')
    return res.redirect('/admin/payments');

  // Resolve course IDs to subscribe
  let courseIds = [];
  if (txn.course_id)    courseIds = [txn.course_id];
  if (txn.promotion_id) {
    const [pcs] = await db.query(
      'SELECT course_id FROM promotion_courses WHERE promotion_id = ?', [txn.promotion_id]
    );
    courseIds = pcs.map(r => r.course_id);
  }

  const { DURATION_DAYS } = require('./catalogController');
  const days    = DURATION_DAYS[txn.duration] || 30;
  const now     = new Date();
  const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  for (const courseId of courseIds) {
    await db.query(`
      INSERT INTO subscriptions
        (student_id, course_id, duration, starts_at, expires_at, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `, [txn.student_id, courseId, txn.duration, now, expires]);
    await db.query(
      'INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)',
      [txn.student_id, courseId]
    );
  }

  await db.query(`
    UPDATE payment_transactions
    SET status='paid', reviewed_by=?, reviewed_at=NOW(), paid_at=NOW()
    WHERE id=?
  `, [req.session.user.id, txn.id]);

  res.redirect('/admin/payments?ok=Payment+approved+and+access+activated');
};

// ─── REJECT PAYMENT ───────────────────────────────────────────────────────────
const rejectPayment = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { rejection_reason } = req.body;
  await db.query(`
    UPDATE payment_transactions
    SET status='rejected', reviewed_by=?, reviewed_at=NOW(), rejection_reason=?
    WHERE id=? AND status='receipt_uploaded'
  `, [req.session.user.id, rejection_reason || 'Payment rejected.', req.params.id]);
  res.redirect('/admin/payments?ok=Payment+rejected');
};

// ─── VIEW RECEIPT FILE ────────────────────────────────────────────────────────

// ─── VIEW RECEIPT (inline preview + download option) ─────────────────────────
const viewReceipt = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const [[txn]] = await db.query(
    'SELECT receipt_filename, receipt_original, student_id FROM payment_transactions WHERE id=?',
    [req.params.id]
  );
  if (!txn || !txn.receipt_filename) return res.status(404).send('Receipt not found');

  const filePath = require('path').join(
    __dirname, '../../uploads/receipts', txn.receipt_filename
  );
  if (!require('fs').existsSync(filePath)) return res.status(404).send('File not found');

  // If ?download=1, force-download; otherwise serve inline for preview
  if (req.query.download === '1') {
    return res.download(filePath, txn.receipt_original || txn.receipt_filename);
  }

  // Detect MIME type from extension for inline display
  const ext  = require('path').extname(txn.receipt_filename).toLowerCase();
  const mime = { '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
                 '.png':'image/png',  '.pdf':'application/pdf' }[ext]
               || 'application/octet-stream';

  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `inline; filename="${txn.receipt_original || txn.receipt_filename}"`);
  res.sendFile(filePath);
};

// ─── PRICING MANAGEMENT ──────────────────────────────────────────────────────
// Shows all courses with a price grid (4 durations × N courses)
// Admin can set / update prices inline; empty = not offered

const DURATIONS = ['1_month', '3_months', '5_months', '1_year'];
const DUR_LABELS = { '1_month':'1 Month', '3_months':'3 Months',
                     '5_months':'5 Months', '1_year':'1 Year' };

const listPricing = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;

  const [courses] = await db.query(
    `SELECT id, course_code, course_name, is_free
     FROM courses WHERE is_published = TRUE ORDER BY course_code`
  );

  // Build a map: courseId → { duration → price_myr }
  const [prices] = await db.query(
    `SELECT course_id, duration, price_myr, is_active FROM course_pricing`
  );
  const priceMap = {};
  for (const p of prices) {
    if (!priceMap[p.course_id]) priceMap[p.course_id] = {};
    priceMap[p.course_id][p.duration] = { price: p.price_myr, active: p.is_active };
  }

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';

  // Build table header
  const durHeaders = DURATIONS.map(d =>
    `<th style="text-align:center">${DUR_LABELS[d]}</th>`
  ).join('');

  // Build rows — each cell is an inline form
  const rows = courses.map(c => {
    const cells = DURATIONS.map(d => {
      const entry = priceMap[c.id] && priceMap[c.id][d];
      const current = entry ? Number(entry.price).toFixed(2) : '';
      const isActive = entry ? entry.active : false;
      return `<td style="text-align:center;padding:.4rem .6rem">
        <form method="POST" action="/admin/pricing/upsert"
              style="display:flex;align-items:center;gap:.3rem;justify-content:center">
          <input type="hidden" name="course_id" value="${c.id}">
          <input type="hidden" name="duration"  value="${d}">
          <span style="font-size:.8rem;color:var(--text-3)">RM</span>
          <input type="number" name="price"
                 value="${current}" min="0" step="0.50"
                 placeholder="—"
                 class="form-input"
                 style="width:80px;padding:.25rem .4rem;
                        font-size:.82rem;text-align:right;
                        font-family:var(--font-mono)">
          <button class="btn ${isActive ? 'btn-success' : 'btn-ghost'}"
                  type="submit"
                  style="padding:.22rem .5rem;font-size:.72rem"
                  title="${isActive ? 'Active — click to save' : 'Not set — enter price and save'}">
            ${current ? '✓' : '+'}
          </button>
        </form>
      </td>`;
    }).join('');

    return `<tr>
      <td>
        <span class="badge badge-klein" style="margin-right:.4rem">${c.course_code}</span>
        ${c.course_name}
        ${c.is_free ? '<span class="badge badge-success" style="margin-left:.3rem;font-size:.65rem">FREE</span>' : ''}
      </td>
      ${cells}
    </tr>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Course Pricing</h1>
      <p class="page-header-sub">
        Set subscription prices per course per duration.
        Leave blank to disable that duration for a course.
      </p>
    </div>
    <a href="/admin/promotions" class="btn btn-gold"
       style="padding:.35rem .9rem;font-size:.82rem">🎁 Manage Promotions</a>
  </div>
  ${alertMsg}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr>
        <th>Course</th>
        ${durHeaders}
      </tr>
      ${rows.length ? rows
        : '<tr><td colspan="5" style="color:var(--text-3)">No published courses.</td></tr>'}
    </table>
  </div>
  <p style="font-size:.78rem;color:var(--text-3);margin-top:.6rem">
    Tip: Enter 0 or leave blank to disable a duration option for that course.
    Changes take effect immediately for new checkouts.
  </p>`;

  res.send(layout('Course Pricing', body, user));
};

// POST — insert or update a single price entry
const upsertPrice = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { course_id, duration, price } = req.body;

  const numPrice = parseFloat(price);

  if (!course_id || !duration || !DURATIONS.includes(duration)) {
    return res.redirect('/admin/pricing?ok=Invalid+input');
  }

  if (!price || isNaN(numPrice) || numPrice <= 0) {
    // Delete the entry (disable this duration for this course)
    await db.query(
      `DELETE FROM course_pricing WHERE course_id=? AND duration=?`,
      [course_id, duration]
    );
    return res.redirect('/admin/pricing?ok=Price+removed');
  }

  // Upsert
  await db.query(`
    INSERT INTO course_pricing (course_id, duration, price_myr, is_active)
    VALUES (?, ?, ?, TRUE)
    ON DUPLICATE KEY UPDATE price_myr=VALUES(price_myr), is_active=TRUE
  `, [course_id, duration, numPrice]);

  res.redirect('/admin/pricing?ok=Price+updated');
};

// ─── PROMOTIONS MANAGEMENT ───────────────────────────────────────────────────

const listPromotions = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;

  const [promos] = await db.query(`
    SELECT p.*,
           GROUP_CONCAT(c.course_code ORDER BY c.course_code SEPARATOR ', ') AS course_codes,
           COUNT(pc.course_id) AS course_count
    FROM   promotions p
    LEFT JOIN promotion_courses pc ON pc.promotion_id = p.id
    LEFT JOIN courses           c  ON pc.course_id    = c.id
    GROUP  BY p.id
    ORDER  BY p.created_at DESC
  `);

  const [courses] = await db.query(
    `SELECT id, course_code, course_name FROM courses
     WHERE is_published=TRUE ORDER BY course_code`
  );
  const courseOpts = courses.map(c =>
    `<option value="${c.id}">${c.course_code} — ${c.course_name}</option>`
  ).join('');

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';

  const rows = promos.map(p => {
    const validBadge = (!p.valid_until || new Date(p.valid_until) >= new Date())
      ? '<span class="badge badge-success">Active</span>'
      : '<span class="badge badge-danger">Expired</span>';
    return `<tr>
      <td style="font-weight:500">${p.title}</td>
      <td>${DUR_LABELS[p.duration] || p.duration}</td>
      <td style="font-weight:700;color:var(--gold)">RM ${Number(p.price_myr).toFixed(2)}</td>
      <td>
        <span style="font-family:var(--font-mono);font-size:.78rem;
                     color:var(--text-2)">${p.course_codes || '—'}</span>
        <span class="badge badge-silver" style="margin-left:.3rem">
          ${p.course_count} course(s)
        </span>
      </td>
      <td>${p.valid_until
        ? new Date(p.valid_until).toLocaleDateString('en-MY')
        : '<span style="color:var(--text-3)">No expiry</span>'}</td>
      <td>${validBadge}</td>
      <td style="white-space:nowrap">
        <a href="/admin/promotions/${p.id}/edit"
           class="btn btn-primary"
           style="padding:.22rem .55rem;font-size:.74rem">Edit</a>
        <form method="POST" action="/admin/promotions/${p.id}/delete"
              style="display:inline;margin-left:.4rem"
              onsubmit="return confirm('Delete promotion: ${p.title}?')">
          <button class="btn btn-danger"
                  style="padding:.22rem .55rem;font-size:.74rem">Delete</button>
        </form>
      </td>
    </tr>`;
  }).join('');

  const durOpts = DURATIONS.map(d =>
    `<option value="${d}">${DUR_LABELS[d]}</option>`
  ).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Promotions</h1>
      <p class="page-header-sub">Bundle multiple courses at a special price</p>
    </div>
    <a href="/admin/pricing" class="btn btn-ghost"
       style="padding:.35rem .9rem;font-size:.82rem">⚙ Course Pricing</a>
  </div>
  ${alertMsg}

  <!-- Create form -->
  <div class="card" style="margin-bottom:1.2rem">
    <div class="section-title">➕ New Promotion</div>
    <form method="POST" action="/admin/promotions/create" style="margin-top:.6rem">
      <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:.8rem">
        <div class="form-group">
          <label class="form-label">Title</label>
          <input class="form-input" name="title" required
                 placeholder="e.g. BM + Mathematics Bundle (3 Months)">
        </div>
        <div class="form-group">
          <label class="form-label">Duration</label>
          <select class="form-select" name="duration">${durOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Bundle Price (RM)</label>
          <input class="form-input" name="price_myr" type="number"
                 min="0" step="0.50" required placeholder="e.g. 110.00">
        </div>
      </div>
      <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:.8rem">
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea class="form-textarea" name="description"
                    style="min-height:58px"
                    placeholder="What's included in this bundle?"></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Valid From (optional)</label>
          <input class="form-input" name="valid_from" type="date">
        </div>
        <div class="form-group">
          <label class="form-label">Valid Until (optional)</label>
          <input class="form-input" name="valid_until" type="date">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Courses in Bundle (hold Ctrl/Cmd to select multiple)</label>
        <select class="form-select" name="course_ids" multiple
                style="height:90px">${courseOpts}</select>
      </div>
      <button class="btn btn-success" type="submit"
              style="padding:.5rem 1.4rem">Create Promotion</button>
    </form>
  </div>

  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Title</th><th>Duration</th><th>Price</th>
          <th>Courses</th><th>Valid Until</th><th>Status</th><th>Actions</th></tr>
      ${rows.length ? rows
        : '<tr><td colspan="7" style="color:var(--text-3)">No promotions yet.</td></tr>'}
    </table>
  </div>`;

  res.send(layout('Promotions', body, user));
};

const createPromotion = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { title, description, duration, price_myr,
          valid_from, valid_until, course_ids } = req.body;

  const [result] = await db.query(`
    INSERT INTO promotions
      (title, description, duration, price_myr, is_active,
       valid_from, valid_until, created_by)
    VALUES (?, ?, ?, ?, TRUE, ?, ?, ?)
  `, [
    title, description || null, duration, price_myr,
    valid_from  || null,
    valid_until || null,
    req.session.user.id
  ]);

  const promoId = result.insertId;

  // Link courses — course_ids can be a single value or array
  const ids = Array.isArray(course_ids) ? course_ids : (course_ids ? [course_ids] : []);
  for (const cid of ids) {
    await db.query(
      `INSERT IGNORE INTO promotion_courses (promotion_id, course_id) VALUES (?,?)`,
      [promoId, cid]
    );
  }

  res.redirect('/admin/promotions?ok=Promotion+created');
};

const editPromoForm = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;

  const [[promo]] = await db.query(
    `SELECT * FROM promotions WHERE id=?`, [req.params.id]
  );
  if (!promo) return res.redirect('/admin/promotions');

  const [linkedCourses] = await db.query(
    `SELECT course_id FROM promotion_courses WHERE promotion_id=?`, [req.params.id]
  );
  const linkedIds = linkedCourses.map(r => r.course_id);

  const [allCourses] = await db.query(
    `SELECT id, course_code, course_name FROM courses
     WHERE is_published=TRUE ORDER BY course_code`
  );

  const durOpts = DURATIONS.map(d =>
    `<option value="${d}" ${d===promo.duration?'selected':''}>${DUR_LABELS[d]}</option>`
  ).join('');

  const courseOpts = allCourses.map(c =>
    `<option value="${c.id}" ${linkedIds.includes(c.id)?'selected':''}>
       ${c.course_code} — ${c.course_name}
     </option>`
  ).join('');

  const toDateInput = (d) => d ? new Date(d).toISOString().slice(0,10) : '';

  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Edit Promotion</h1></div>
    <a href="/admin/promotions" class="btn btn-ghost">← Back</a>
  </div>
  <div class="card" style="max-width:640px">
    <form method="POST" action="/admin/promotions/${promo.id}/update">
      <div class="form-group">
        <label class="form-label">Title</label>
        <input class="form-input" name="title"
               value="${promo.title}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Description</label>
        <textarea class="form-textarea" name="description"
                  style="min-height:70px">${promo.description||''}</textarea>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.8rem">
        <div class="form-group">
          <label class="form-label">Duration</label>
          <select class="form-select" name="duration">${durOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Bundle Price (RM)</label>
          <input class="form-input" name="price_myr" type="number"
                 min="0" step="0.50" value="${Number(promo.price_myr).toFixed(2)}" required>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.8rem">
        <div class="form-group">
          <label class="form-label">Valid From</label>
          <input class="form-input" name="valid_from" type="date"
                 value="${toDateInput(promo.valid_from)}">
        </div>
        <div class="form-group">
          <label class="form-label">Valid Until</label>
          <input class="form-input" name="valid_until" type="date"
                 value="${toDateInput(promo.valid_until)}">
        </div>
        <div class="form-group">
          <label class="form-label">Status</label>
          <select class="form-select" name="is_active">
            <option value="1" ${promo.is_active?'selected':''}>Active</option>
            <option value="0" ${!promo.is_active?'selected':''}>Inactive</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Courses in Bundle (hold Ctrl/Cmd to multi-select)</label>
        <select class="form-select" name="course_ids" multiple
                style="height:100px">${courseOpts}</select>
      </div>
      <div style="display:flex;gap:.6rem;margin-top:.3rem">
        <button class="btn btn-primary" type="submit"
                style="padding:.5rem 1.2rem">Save Changes</button>
        <a href="/admin/promotions" class="btn btn-ghost">Cancel</a>
      </div>
    </form>
  </div>`;

  res.send(layout(`Edit: ${promo.title}`, body, user));
};

const updatePromotion = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { title, description, duration, price_myr,
          valid_from, valid_until, is_active, course_ids } = req.body;
  const promoId = req.params.id;

  await db.query(`
    UPDATE promotions
    SET title=?, description=?, duration=?, price_myr=?,
        is_active=?, valid_from=?, valid_until=?
    WHERE id=?
  `, [
    title, description || null, duration, price_myr,
    is_active === '1' ? 1 : 0,
    valid_from  || null,
    valid_until || null,
    promoId
  ]);

  // Replace linked courses entirely
  await db.query(`DELETE FROM promotion_courses WHERE promotion_id=?`, [promoId]);
  const ids = Array.isArray(course_ids) ? course_ids : (course_ids ? [course_ids] : []);
  for (const cid of ids) {
    await db.query(
      `INSERT IGNORE INTO promotion_courses (promotion_id, course_id) VALUES (?,?)`,
      [promoId, cid]
    );
  }

  res.redirect('/admin/promotions?ok=Promotion+updated');
};

const deletePromotion = async (req, res) => {
  if (!requireAuth(req, res)) return;
  // promotion_courses will cascade delete due to FK constraint
  await db.query(`DELETE FROM promotions WHERE id=?`, [req.params.id]);
  res.redirect('/admin/promotions?ok=Promotion+deleted');
};

// ─── Exports ──────────────────────────────────────────────────────────────────
// ─── NEW USER FORM ────────────────────────────────────────────────────────────
const newUserForm = (req, res) => {
  if (!requireAuth(req, res)) return;
  const user = req.session.user;
  const errMsg = req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';
  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">Add New User</h1></div>
    <a href="/admin/users" class="btn btn-ghost">← Back to Users</a>
  </div>
  ${errMsg}
  <div class="card" style="max-width:520px;padding:1.6rem">
    <form method="POST" action="/admin/users/create">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.8rem">
        <div class="form-group">
          <label class="form-label">Username <span style="color:var(--danger)">*</span></label>
          <input class="form-input" name="username" required autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label">Password <span style="color:var(--danger)">*</span></label>
          <input class="form-input" type="password" name="password" required minlength="6">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label class="form-label">Full Name</label>
          <input class="form-input" name="full_name">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label class="form-label">Email</label>
          <input class="form-input" type="email" name="email">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label class="form-label">School / Institution</label>
          <input class="form-input" name="school">
        </div>
        <div class="form-group">
          <label class="form-label">Role</label>
          <select class="form-select" name="role">
            <option value="student">student</option>
            <option value="teacher">teacher</option>
            <option value="parent">parent</option>
            <option value="admin">admin</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Status</label>
          <select class="form-select" name="is_active">
            <option value="1">Active</option>
            <option value="0">Disabled</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:.6rem;margin-top:.5rem">
        <button class="btn btn-primary" type="submit">Create User</button>
        <a href="/admin/users" class="btn btn-ghost">Cancel</a>
      </div>
    </form>
  </div>`;
  res.send(layout('Add New User', body, user));
};

const createUser = async (req, res) => {
  if (!requireAuth(req, res)) return;
  const { username, password, full_name, email, school, role, is_active } = req.body;
  const ALLOWED_ROLES = ['student', 'teacher', 'parent', 'admin'];
  const safeRole = ALLOWED_ROLES.includes(role) ? role : 'student';

  if (!username || !password || password.length < 6) {
    return res.redirect('/admin/users/new?err=Username+and+password+(min+6+chars)+required');
  }
  try {
    const bcrypt = require('bcrypt');
    const hashed = await bcrypt.hash(password, 12);
    await db.query(
      'INSERT INTO users (username, password, full_name, email, school, role, is_active) VALUES (?,?,?,?,?,?,?)',
      [username, hashed, full_name || null, email || null, school || null, safeRole, is_active === '0' ? 0 : 1]
    );
    res.redirect('/admin/users?updated=1');
  } catch (err) {
    const msg = err.code === 'ER_DUP_ENTRY'
      ? 'Username+already+exists'
      : encodeURIComponent(err.message);
    res.redirect(`/admin/users/new?err=${msg}`);
  }
};

module.exports = {
  dashboard,
  listUsers, newUserForm, createUser, editUserForm, updateUser, deleteUser,
  listGrades, editGradeForm, updateGrade,
  search,
  listAnnouncements, createAnnouncement, deleteAnnouncement,
  listCourses, createCourse, editCourseForm, updateCourse, deleteCourse,
  manageEnrollments, addEnrollment, removeEnrollment,
  listParentLinks, addParentLink, removeParentLink,
  importPage, importUsers, importEnrollments,
  listPayments, reviewPayment, approvePayment, rejectPayment, viewReceipt,
  listPricing,   upsertPrice,
  listPromotions, createPromotion, editPromoForm,
  updatePromotion, deletePromotion
};