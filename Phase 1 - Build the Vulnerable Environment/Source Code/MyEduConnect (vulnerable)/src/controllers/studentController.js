// MyEduConnect — Student Portal

const path = require('path');
const fs   = require('fs');
const db   = require('../config/db');

function requireLogin(req, res) {
  if (!req.session.user) { res.redirect('/login'); return false; }
  return true;
}

// ─── Shared nav snippet ───────────────────────────────────────────────────────
const studentNav = (user) => `
  <aside class="sidebar">
    <div class="sidebar-brand">
      <span class="logo-text">MyEduConnect</span>
      <span class="logo-sub">Student Portal</span>
    </div>
    <div class="sidebar-user">
      <div class="user-avatar" style="background:linear-gradient(135deg,var(--klein),#0051d4)">
        ${(user.full_name || user.username || 'S').charAt(0).toUpperCase()}
      </div>
      <div class="user-info">
        <div class="user-name">${user.full_name || user.username}</div>
        <div class="user-role">${user.role}</div>
      </div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Learning</div>
      <a href="/student/dashboard"   class="nav-item"><span class="nav-icon">▦</span> Dashboard</a>
      <a href="/student/grades?student_id=${user.id}" class="nav-item"><span class="nav-icon">📊</span> My Grades</a>
      <a href="/student/submissions" class="nav-item"><span class="nav-icon">📤</span> My Submissions</a>
      <a href="/student/profile"     class="nav-item"><span class="nav-icon">👤</span> Profile</a>

      <div class="nav-section-label" style="margin-top:.5rem">Payments</div>
      <a href="/student/payments"      class="nav-item"><span class="nav-icon">💳</span> My Payments</a>
      <a href="/student/subscriptions" class="nav-item"><span class="nav-icon">🔓</span> Subscriptions</a>
      <a href="/catalog"               class="nav-item"><span class="nav-icon">🛒</span> Course Catalog</a>
    </nav>
    <div class="sidebar-footer">
      <a href="/logout" class="nav-item danger"><span class="nav-icon">⬛</span> Logout</a>
    </div>
  </aside>`;

const layout = (title, body, user) => `
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — MyEduConnect</title>
  <link rel="stylesheet" href="/css/theme.css">
  <script src="/js/theme.js"></script>
</head>
<body>
<div class="app-shell">
  ${studentNav(user)}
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

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
exports.dashboard = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const user = req.session.user;

  const [announcements] = await db.query(`
    SELECT * FROM announcements
    WHERE target_role IN ('all','student')
    ORDER BY created_at DESC LIMIT 5
  `);

  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name, c.description,
           u.full_name AS teacher_name
    FROM   enrollments e
    JOIN   courses c ON e.course_id  = c.id
    JOIN   users   u ON c.teacher_id = u.id
    WHERE  e.student_id = ?
  `, [user.id]);

  const annHtml = announcements.length > 0 ? `
  <div style="margin-bottom:1.5rem">
    <div class="section-title">📢 Announcements</div>
    ${announcements.map(a => `
      <div class="announcement">
        <div class="ann-title">${a.title}</div>
        <!-- VULN V-02: content output without encoding -->
        <div class="ann-content">${a.content}</div>
        <div class="ann-meta">${new Date(a.created_at).toLocaleDateString('en-MY')}</div>
      </div>`).join('')}
  </div>` : '';

  const courseRows = courses.map(c => `
    <div class="course-card">
      <div>
        <div class="cc-code">${c.course_code}</div>
        <div class="cc-name">
          <a href="/student/courses/${c.id}"
             style="color:inherit;text-decoration:none">${c.course_name}</a>
        </div>
        <!-- VULN V-02: description from DB, not encoded -->
        <div class="cc-meta">Teacher: ${c.teacher_name} &nbsp;·&nbsp; ${c.description||''}</div>
      </div>
      <a href="/student/courses/${c.id}" class="btn btn-primary"
         style="flex-shrink:0">View Course →</a>
    </div>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Welcome back</h1>
      <p class="page-header-sub">${user.full_name || user.username} · ${user.role}</p>
    </div>
  </div>
  ${annHtml}
  <div class="section-title">📚 My Courses (${courses.length})</div>
  ${courses.length === 0
    ? `<div class="card" style="text-align:center;padding:2.5rem;color:var(--text-3)">No courses enrolled.</div>`
    : `<div class="animate-list">${courseRows}</div>`}`;

  res.send(layout('Dashboard', body, user));
};

// ─── GRADES (VULN V-03 IDOR) ──────────────────────────────────────────────────
exports.grades = async (req, res) => {
  if (!requireLogin(req, res)) return;
  // VULN V-03: student_id from URL, not validated against session user
  const studentId = req.query.student_id;

  const [grades] = await db.query(`
    SELECT c.course_name, g.grade, g.remarks
    FROM   grades  g
    JOIN   courses c ON g.course_id  = c.id
    WHERE  g.student_id = ?
  `, [studentId]);

  const [[info]] = await db.query(
    'SELECT full_name, email, school FROM users WHERE id = ?', [studentId]
  );

  const user = req.session.user;
  const gradeRows = grades.map(g => {
    const color = g.grade == null ? 'var(--text-3)' : g.grade >= 50 ? 'var(--green)' : 'var(--danger)';
    return `<tr>
      <td style="font-weight:500">${g.course_name}</td>
      <td style="font-weight:700;color:${color}">${g.grade!=null?g.grade:'—'}</td>
      <td style="color:var(--text-2);font-size:.85rem">${g.remarks||'—'}</td>
    </tr>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Grades</h1>
      <p class="page-header-sub">Student ID: ${studentId}</p>
    </div>
    <a href="/student/dashboard" class="btn btn-ghost">← Dashboard</a>
  </div>
  <div class="card" style="margin-bottom:1rem">
    <p style="font-size:.85rem;color:var(--text-2)">
      <strong style="color:var(--text)">${info ? (info.full_name||'—') : 'N/A'}</strong>
      &nbsp;·&nbsp; ${info ? (info.email||'—') : ''}
      &nbsp;·&nbsp; ${info ? (info.school||'—') : ''}
    </p>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Course</th><th>Grade</th><th>Remarks</th></tr>
      ${grades.length ? gradeRows : '<tr><td colspan="3" style="color:var(--text-3)">No grades found.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('My Grades', body, user));
};

// ─── PROFILE (VULN V-02 Stored XSS) ─────────────────────────────────────────
exports.showProfile = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const user = req.session.user;

  // Fetch latest data from DB (session may be stale after update)
  const [[dbUser]] = await db.query(
    `SELECT id, username, full_name, email, school, role, created_at
     FROM users WHERE id = ?`,
    [user.id]
  );

  const alertMsg = req.query.updated
    ? `<div class="alert alert-success">✅ Profile updated successfully.</div>`
    : req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">My Profile</h1>
      <p class="page-header-sub">Update your display name and school information</p>
    </div>
  </div>
  ${alertMsg}

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;align-items:start">

    <!-- Edit Form -->
    <div class="card">
      <div class="section-title">✏️ Edit Profile</div>
      <form id="profileForm" style="margin-top:.6rem">
        <div class="form-group">
          <label class="form-label">Username (read-only)</label>
          <input class="form-input" value="${dbUser.username}" disabled
                 style="opacity:.5;cursor:not-allowed">
        </div>
        <div class="form-group">
          <label class="form-label">Full Name</label>
          <!-- VULN V-02: value stored without sanitization -->
          <input class="form-input" id="full_name" name="full_name"
                 value="${dbUser.full_name || ''}"
                 placeholder="Enter your full name">
        </div>
        <div class="form-group">
          <label class="form-label">School / Institution</label>
          <input class="form-input" id="school" name="school"
                 value="${dbUser.school || ''}"
                 placeholder="e.g. SMK Dutamas">
        </div>
        <div class="form-group">
          <label class="form-label">Email (read-only)</label>
          <input class="form-input" value="${dbUser.email || '—'}" disabled
                 style="opacity:.5;cursor:not-allowed">
        </div>
        <div id="formMsg"></div>
        <button type="submit" class="btn btn-primary"
                style="width:100%;padding:.65rem;margin-top:.3rem">
          Save Changes
        </button>
      </form>
    </div>

    <!-- Account Info (read-only) -->
    <div>
      <div class="card" style="margin-bottom:.8rem">
        <div class="section-title">👤 Account Info</div>
        <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.5rem;font-size:.86rem">
          <div style="display:flex;justify-content:space-between">
            <span style="color:var(--text-3)">User ID</span>
            <span style="font-family:var(--font-mono);color:var(--text-2)">#${dbUser.id}</span>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span style="color:var(--text-3)">Role</span>
            <span class="badge role-${dbUser.role}">${dbUser.role}</span>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span style="color:var(--text-3)">Member Since</span>
            <span style="color:var(--text-2);font-family:var(--font-mono);font-size:.8rem">
              ${new Date(dbUser.created_at).toLocaleDateString('en-MY')}
            </span>
          </div>
        </div>
      </div>

      <div class="card" style="border-color:rgba(245,158,11,.3);background:rgba(245,158,11,.04)">
        <div style="font-size:.78rem;color:var(--warning);font-weight:600;margin-bottom:.4rem">
          ⚠ Security Notice
        </div>
        <p style="font-size:.8rem;color:var(--text-2);margin:0;line-height:1.6">
          To change your password or email address,
          please contact the school administrator.
        </p>
      </div>
    </div>

  </div>

  <script>
    document.getElementById('profileForm').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = document.getElementById('formMsg');
      msg.innerHTML = '';

      const res = await fetch('/student/profile', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          full_name: document.getElementById('full_name').value,
          school:    document.getElementById('school').value
        })
      });

      const data = await res.json();
      if (data.success) {
        msg.innerHTML = '<div class="alert alert-success" style="margin-top:.6rem">✅ Profile updated!</div>';
        setTimeout(() => location.reload(), 1200);
      } else {
        msg.innerHTML = \`<div class="alert alert-danger" style="margin-top:.6rem">❌ \${data.error || 'Update failed'}</div>\`;
      }
    });
  </script>`;

  res.send(layout('My Profile', body, user));
};

exports.updateProfile = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const { full_name, school } = req.body;
  const userId = req.session.user.id;
  // VULN V-02: no sanitization — attacker can store <script>alert(1)</script>
  await db.query(
    'UPDATE users SET full_name=?, school=? WHERE id=?',
    [full_name, school, userId]
  );
  req.session.user.full_name = full_name;
  res.json({ success: true, message: 'Profile updated' });
};

// ─── COURSE PAGE (VULN V-03: no enrollment check) ────────────────────────────
// ─── COURSE PAGE (VULN V-03: no enrollment check, subscription is checked by middleware) ──
exports.coursePage = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const user         = req.session.user;
  const courseId     = req.params.courseId;
  const isSubscribed = req.isSubscribed || false;  // set by attachSubscription middleware

  const [[course]] = await db.query(`
    SELECT c.*, u.full_name AS teacher_name
    FROM   courses c LEFT JOIN users u ON c.teacher_id = u.id
    WHERE  c.id = ?
  `, [courseId]);
  if (!course) return res.status(404).send('Course not found');

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>`
    : req.query.err
    ? `<div class="alert alert-danger">❌ ${req.query.err}</div>`
    : '';

  // ── Materials ──────────────────────────────────────────────────────────────
  // All students can see the list; free materials can be downloaded by anyone;
  // paid materials are locked (show lock icon) unless subscribed.
  const [materials] = await db.query(
    'SELECT * FROM materials WHERE course_id = ? ORDER BY created_at DESC', [courseId]
  );

  const matRows = materials.map(m => {
    const canAccess = isSubscribed || m.is_free;
    const downloadCell = canAccess
      ? `<a href="/student/download/${m.stored_filename||''}"
            class="btn btn-primary" style="padding:.22rem .55rem;font-size:.75rem">
           ⬇ Download
         </a>`
      : `<span style="color:var(--text-3);font-size:.82rem">🔒 Subscribe to access</span>`;
    return `<tr style="${canAccess ? '' : 'opacity:.65'}">
      <td style="font-weight:500">
        ${m.is_free
          ? '<span class="badge badge-success" style="margin-right:.4rem;font-size:.65rem">FREE</span>'
          : '<span class="badge badge-gold" style="margin-right:.4rem;font-size:.65rem">PAID</span>'}
        ${m.title}
      </td>
      <td style="color:var(--text-2);font-size:.82rem">${m.description||'—'}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">
        ${m.original_filename||'—'}</td>
      <td>${m.file_size?(m.file_size/1024).toFixed(1)+' KB':'—'}</td>
      <td>${downloadCell}</td>
    </tr>`;
  }).join('');

  // ── Assignments ────────────────────────────────────────────────────────────
  const [assignments] = await db.query(`
    SELECT a.*,
           s.id AS submission_id, s.status AS sub_status,
           s.score AS sub_score, s.feedback AS sub_feedback
    FROM   assignments a
    LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=?
    WHERE  a.course_id=?
    ORDER  BY a.created_at DESC
  `, [user.id, courseId]);

  const asnRows = assignments.map(a => {
    const isPastDue  = a.due_date && new Date(a.due_date) < new Date();
    const submitted  = !!a.submission_id;
    const canSubmit  = isSubscribed || a.is_free;

    let submitCell;
    if (!canSubmit) {
      submitCell = `<span style="color:var(--text-3);font-size:.82rem">🔒 Subscribe to submit</span>`;
    } else if (submitted) {
      submitCell = `
        <span class="badge badge-success">✅ Submitted</span>
        ${a.sub_score != null
          ? `<br><span style="font-size:.77rem;color:var(--green)">Score: ${a.sub_score} / ${a.max_score}</span>
             <span style="font-size:.77rem;color:var(--text-3)"> · ${a.sub_feedback||''}</span>`
          : `<br><span style="font-size:.77rem;color:var(--text-3)">Awaiting grading</span>`}`;
    } else {
      submitCell = `
        <form method="POST" action="/student/assignments/${a.id}/submit"
              enctype="multipart/form-data"
              style="display:flex;gap:.4rem;align-items:center;flex-wrap:wrap">
          <input type="file" name="file" required class="form-input"
                 style="font-size:.78rem;padding:.25rem;flex:1;min-width:140px">
          <button class="btn ${isPastDue?'btn-danger':'btn-primary'}"
                  style="padding:.28rem .7rem;font-size:.77rem;flex-shrink:0">
            ${isPastDue ? '⚠ Submit (Late)' : 'Submit'}
          </button>
        </form>`;
    }
    return `<tr style="${canSubmit ? '' : 'opacity:.65'}">
      <td style="font-weight:500">${a.title}</td>
      <td style="font-size:.82rem;color:var(--text-2)">${a.description||'—'}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;
                 color:${isPastDue?'var(--danger)':'var(--text-3)'}">
        ${a.due_date ? new Date(a.due_date).toLocaleString('en-MY') : 'No deadline'}
        ${isPastDue&&!submitted ? '<br><span class="badge badge-danger" style="font-size:.68rem">PAST DUE</span>' : ''}
      </td>
      <td><span class="badge badge-gold">${a.max_score}</span></td>
      <td>${submitCell}</td>
    </tr>`;
  }).join('');

  // ── Subscribe CTA (shown if not subscribed and course is paid) ─────────────
  const subscribeCta = (!isSubscribed && !course.is_free) ? `
  <div style="background:linear-gradient(135deg,rgba(0,47,167,.15),rgba(201,168,76,.08));
              border:1px solid rgba(201,168,76,.3);border-radius:var(--radius);
              padding:1.2rem 1.5rem;margin-bottom:1.5rem;
              display:flex;align-items:center;justify-content:space-between;gap:1rem;
              flex-wrap:wrap">
    <div>
      <div style="font-weight:600;margin-bottom:.25rem">
        🔒 Subscribe to access full course content
      </div>
      <div style="font-size:.83rem;color:var(--text-2)">
        Get full access to all materials, assignments and live sessions.
      </div>
    </div>
    <a href="/catalog/course/${courseId}"
       class="btn btn-gold" style="padding:.5rem 1.2rem;flex-shrink:0">
      View Plans →
    </a>
  </div>` : '';

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">${course.course_code}</h1>
      <p class="page-header-sub">
        ${course.course_name} · Teacher: ${course.teacher_name||'—'}
        ${isSubscribed
          ? '<span class="badge badge-success" style="margin-left:.6rem">✅ Subscribed</span>'
          : course.is_free
          ? '<span class="badge badge-success" style="margin-left:.6rem">FREE</span>'
          : '<span class="badge badge-warning" style="margin-left:.6rem">🔒 Not Subscribed</span>'}
      </p>
    </div>
    <a href="/student/dashboard" class="btn btn-ghost">← Dashboard</a>
  </div>
  ${alertMsg}
  ${subscribeCta}

  <div class="section-title">📁 Course Materials (${materials.length})</div>
  ${materials.length === 0
    ? `<p style="color:var(--text-3);margin-bottom:1.5rem">No materials uploaded yet.</p>`
    : `<div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
        <table class="data-table">
          <tr><th>Title</th><th>Description</th><th>Filename</th><th>Size</th><th>Download</th></tr>
          ${matRows}
        </table>
       </div>`}

  <div class="section-title">📝 Assignments (${assignments.length})</div>
  ${assignments.length === 0
    ? `<p style="color:var(--text-3)">No assignments yet.</p>`
    : `<div class="card" style="padding:0;overflow:hidden">
        <table class="data-table">
          <tr><th>Title</th><th>Instructions</th><th>Due Date</th><th>Max Score</th><th>Submit</th></tr>
          ${asnRows}
        </table>
       </div>`}`;

  res.send(layout(course.course_code, body, user));
};

// ─── SUBMIT ASSIGNMENT ────────────────────────────────────────────────────────
exports.submitAssignment = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const user = req.session.user;
  const [[assignment]] = await db.query('SELECT * FROM assignments WHERE id=?', [req.params.id]);
  if (!assignment) return res.status(404).send('Assignment not found');
  const redirect = `/student/courses/${assignment.course_id}`;
  if (!req.file) return res.redirect(`${redirect}?err=No+file+selected`);
  const isLate = assignment.due_date && new Date(assignment.due_date) < new Date();
  const status = isLate ? 'late' : 'submitted';
  try {
    await db.query(`
      INSERT INTO submissions (assignment_id,student_id,stored_filename,original_filename,file_type,file_size,status)
      VALUES (?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE
        stored_filename=VALUES(stored_filename), original_filename=VALUES(original_filename),
        file_type=VALUES(file_type), file_size=VALUES(file_size), status=VALUES(status),
        submitted_at=NOW(), score=NULL, feedback=NULL, graded_by=NULL, graded_at=NULL
    `, [req.params.id, user.id, req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, status]);
    const msg = isLate ? 'Assignment submitted (marked as late)' : 'Assignment submitted successfully';
    res.redirect(`${redirect}?ok=${encodeURIComponent(msg)}`);
  } catch(err) {
    res.redirect(`${redirect}?err=${encodeURIComponent(err.message)}`);
  }
};

// ─── MY SUBMISSIONS ───────────────────────────────────────────────────────────
exports.mySubmissions = async (req, res) => {
  if (!requireLogin(req, res)) return;
  const user = req.session.user;
  const [submissions] = await db.query(`
    SELECT s.*, a.title AS assignment_title, a.max_score, c.course_code, c.course_name
    FROM   submissions s
    JOIN   assignments a ON s.assignment_id = a.id
    JOIN   courses     c ON a.course_id     = c.id
    WHERE  s.student_id = ?
    ORDER  BY s.submitted_at DESC
  `, [user.id]);

  const statusColors = { submitted:'var(--warning)', graded:'var(--green)', late:'var(--danger)' };
  const rows = submissions.map(s => {
    const scoreColor = s.score==null ? 'var(--text-3)' : s.score >= s.max_score*0.5 ? 'var(--green)' : 'var(--danger)';
    return `<tr>
      <td><span class="badge badge-klein">${s.course_code}</span></td>
      <td style="font-weight:500">${s.assignment_title}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">${s.original_filename||'—'}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">${new Date(s.submitted_at).toLocaleString('en-MY')}</td>
      <td><span class="badge" style="background:rgba(0,0,0,.2);color:${statusColors[s.status]||'var(--text-3)'};border:1px solid ${statusColors[s.status]||'transparent'}">${s.status}</span></td>
      <td style="font-weight:700;color:${scoreColor}">${s.score!=null?`${s.score} / ${s.max_score}`:'—'}</td>
      <td style="color:var(--text-2);font-size:.82rem">${s.feedback||'—'}</td>
    </tr>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">My Submissions</h1>
    <p class="page-header-sub">${submissions.length} submission(s)</p></div>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Course</th><th>Assignment</th><th>File</th>
          <th>Submitted</th><th>Status</th><th>Score</th><th>Feedback</th></tr>
      ${submissions.length ? rows : '<tr><td colspan="7" style="color:var(--text-3)">No submissions yet.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('My Submissions', body, user));
};

// ─── DOWNLOAD MATERIAL (VULN V-03) ───────────────────────────────────────────
exports.downloadMaterial = (req, res) => {
  if (!requireLogin(req, res)) return;
  const safeFilename = path.basename(req.params.filename);
  const filePath = path.join(__dirname, '../../uploads/materials', safeFilename);
  if (!fs.existsSync(filePath)) return res.status(404).send('File not found');
  res.download(filePath, safeFilename);
};