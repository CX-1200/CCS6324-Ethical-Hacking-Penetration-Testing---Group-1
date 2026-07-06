// MyEduConnect — Teacher Portal

const path = require('path');
const fs   = require('fs');
const db   = require('../config/db');
const he = require('he');

// ─── Shared Layout ────────────────────────────────────────────────────────────
const layout = (title, body, user) => `
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Teacher Portal</title>
  <link rel="stylesheet" href="/css/theme.css">
  <script src="/js/theme.js"></script>
</head>
<body>
<div class="app-shell">
  <aside class="sidebar">
    <div class="sidebar-brand">
      <span class="logo-text">MyEduConnect</span>
      <span class="logo-sub">Teacher Portal</span>
    </div>
    <div class="sidebar-user">
      <div class="user-avatar" style="background:linear-gradient(135deg,#1a7f37,#22c55e)">
        ${(user.full_name || user.username || 'T').charAt(0).toUpperCase()}
      </div>
      <div class="user-info">
        <div class="user-name">${user.full_name || user.username}</div>
        <div class="user-role" style="color:var(--green)">${user.role}</div>
      </div>
    </div>
    <nav class="sidebar-nav">
      <div class="nav-section-label">Teaching</div>
      <a href="/teacher/dashboard" class="nav-item"><span class="nav-icon">▦</span> My Courses</a>
      <div class="nav-section-label" style="margin-top:.6rem">Portals</div>
      <a href="/admin/dashboard"   class="nav-item"><span class="nav-icon">🏛️</span> Admin View</a>
      <a href="/student/dashboard" class="nav-item"><span class="nav-icon">🎓</span> Student View</a>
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

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
const dashboard = async (req, res) => {
  const user = req.session.user;

  const [announcements] = await db.query(`
    SELECT * FROM announcements
    WHERE target_role IN ('all','teacher')
    ORDER BY created_at DESC LIMIT 5
  `);

  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name,
           COUNT(DISTINCT e.student_id) AS student_count,
           COUNT(DISTINCT a.id)         AS assignment_count,
           COUNT(DISTINCT m.id)         AS material_count
    FROM   courses     c
    LEFT JOIN enrollments e ON e.course_id = c.id
    LEFT JOIN assignments a ON a.course_id = c.id
    LEFT JOIN materials   m ON m.course_id = c.id
    WHERE  c.teacher_id = ?
    GROUP  BY c.id
  `, [user.id]);

  const annHtml = announcements.length > 0 ? `
  <div style="margin-bottom:1.5rem">
    <div class="section-title">📢 Announcements</div>
    ${announcements.map(a => `
      <div class="announcement">
        <div class="ann-title">${a.title}</div>
        <div class="ann-content">${a.content}</div>
        <div class="ann-meta">${new Date(a.created_at).toLocaleDateString('en-MY')}</div>
      </div>`).join('')}
  </div>` : '';

  const courseCards = courses.length === 0
    ? `<div class="card" style="text-align:center;padding:2.5rem;color:var(--text-3)">No courses assigned to you yet.</div>`
    : `<div class="animate-list">
        ${courses.map(c => `
        <div class="course-card">
          <div>
            <div class="cc-code">${c.course_code}</div>
            <div class="cc-name">${c.course_name}</div>
            <div class="cc-meta">
              👥 ${c.student_count} students &nbsp;·&nbsp;
              📝 ${c.assignment_count} assignments &nbsp;·&nbsp;
              📁 ${c.material_count} materials
            </div>
          </div>
          <a href="/teacher/courses/${c.id}" class="btn btn-success">Manage →</a>
        </div>`).join('')}
      </div>`;

  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">My Courses</h1>
    <p class="page-header-sub">${courses.length} course(s) assigned</p></div>
  </div>
  ${annHtml}
  ${courseCards}`;
  res.send(layout('My Courses', body, user));
};

// ─── COURSE DETAIL ────────────────────────────────────────────────────────────
const courseDetail = async (req, res) => {
  const user     = req.session.user;
  const courseId = req.params.courseId;

  const [[course]] = await db.query('SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) return res.status(404).send('Course not found');

  const [students] = await db.query(`
    SELECT u.id, u.username, u.full_name, u.email, g.grade, g.remarks
    FROM   enrollments e
    JOIN   users u ON e.student_id = u.id
    LEFT JOIN grades g ON g.student_id = u.id AND g.course_id = ?
    WHERE  e.course_id = ?
    ORDER  BY u.full_name
  `, [courseId, courseId]);

  const [materials] = await db.query(
    'SELECT * FROM materials WHERE course_id = ? ORDER BY created_at DESC', [courseId]
  );

  const [assignments] = await db.query(`
    SELECT a.*,
           COUNT(s.id)                                   AS total_submissions,
           SUM(CASE WHEN s.score IS NOT NULL THEN 1 END) AS graded_count
    FROM   assignments a
    LEFT JOIN submissions s ON s.assignment_id = a.id
    WHERE  a.course_id = ?
    GROUP  BY a.id
    ORDER  BY a.created_at DESC
  `, [courseId]);

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>`
    : req.query.err
    ? `<div class="alert alert-danger">❌ ${req.query.err}</div>`
    : '';

  const matRows = materials.map(m => `
    <tr>
      <td style="font-weight:500">${m.title}</td>
      <td style="color:var(--text-2);font-size:.82rem">${m.description||'—'}</td>
      <td style="font-family:var(--font-mono);font-size:.78rem;color:var(--text-3)">
        ${m.original_filename||'—'}</td>
      <td>${m.file_size ? (m.file_size/1024).toFixed(1)+' KB' : '—'}</td>
      <td style="white-space:nowrap">
        ${m.stored_filename
          ? `<a href="/teacher/download/materials/${m.stored_filename}" class="btn btn-primary" style="padding:.22rem .6rem;font-size:.75rem">⬇ Download</a>`
          : ''}
        <form method="POST" action="/teacher/materials/${m.id}/delete"
              style="display:inline;margin-left:.4rem"
              onsubmit="return confirm('Delete this material?')">
          <button class="btn btn-danger" style="padding:.22rem .6rem;font-size:.75rem">Delete</button>
        </form>
      </td>
    </tr>`).join('');

  const asnRows = assignments.map(a => `
    <tr>
      <td style="font-weight:500">${a.title}</td>
      <td style="color:var(--text-3);font-family:var(--font-mono);font-size:.77rem">
        ${a.due_date ? new Date(a.due_date).toLocaleDateString('en-MY') : '—'}</td>
      <td><span class="badge badge-gold">${a.max_score}</span></td>
      <td><span class="badge badge-silver">${a.total_submissions||0} submitted</span>
          <span class="badge badge-success" style="margin-left:.3rem">${a.graded_count||0} graded</span></td>
      <td>
        <a href="/teacher/assignments/${a.id}/submissions"
           class="btn btn-gold" style="padding:.22rem .6rem;font-size:.75rem">View Submissions</a>
      </td>
    </tr>`).join('');

  const stuRows = students.map(s => {
    const gradeColor = s.grade==null?'var(--text-3)':s.grade>=50?'var(--green)':'var(--danger)';
    return `<tr>
      <td style="font-weight:500">${s.full_name||s.username}</td>
      <td style="color:var(--text-2)">${s.email||'—'}</td>
      <td style="font-weight:700;color:${gradeColor}">${s.grade!=null?s.grade:'—'}</td>
      <td style="color:var(--text-2);font-size:.82rem">${s.remarks||'—'}</td>
    </tr>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">${course.course_code}</h1>
      <p class="page-header-sub">${course.course_name}</p>
    </div>
    <a href="/teacher/dashboard" class="btn btn-ghost">← My Courses</a>
  </div>
  ${alertMsg}

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;margin-bottom:1.5rem">

    <!-- Upload Material -->
    <div class="card">
      <div class="section-title">📁 Upload Material</div>
      <form method="POST" action="/teacher/courses/${courseId}/materials"
            enctype="multipart/form-data" style="margin-top:.5rem">
        <div class="form-group">
          <label class="form-label">Title</label>
          <input class="form-input" name="title" required placeholder="e.g. Chapter 3 Notes">
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea class="form-textarea" name="description"
                    placeholder="Brief description" style="min-height:60px"></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">File (PDF, Word, PPT, Image — max 10MB)</label>
          <input class="form-input" type="file" name="file" required>
        </div>
        <button class="btn btn-success" type="submit" style="width:100%">Upload Material</button>
      </form>
    </div>

    <!-- Create Assignment -->
    <div class="card">
      <div class="section-title">📝 New Assignment</div>
      <form method="POST" action="/teacher/courses/${courseId}/assignments" style="margin-top:.5rem">
        <div class="form-group">
          <label class="form-label">Title</label>
          <input class="form-input" name="title" required placeholder="Assignment title">
        </div>
        <div class="form-group">
          <label class="form-label">Instructions</label>
          <textarea class="form-textarea" name="description"
                    placeholder="Instructions for students" style="min-height:60px"></textarea>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:.6rem">
          <div class="form-group">
            <label class="form-label">Due Date</label>
            <input class="form-input" type="datetime-local" name="due_date">
          </div>
          <div class="form-group">
            <label class="form-label">Max Score</label>
            <input class="form-input" type="number" name="max_score" value="100">
          </div>
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%">Create Assignment</button>
      </form>
    </div>
  </div>

  <div class="section-title">📁 Course Materials (${materials.length})</div>
  ${materials.length === 0
    ? `<p style="color:var(--text-3);margin-bottom:1.5rem">No materials uploaded yet.</p>`
    : `<div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
        <table class="data-table">
          <tr><th>Title</th><th>Description</th><th>Filename</th><th>Size</th><th>Actions</th></tr>
          ${matRows}
        </table>
      </div>`}

  <div class="section-title">📝 Assignments (${assignments.length})</div>
  ${assignments.length === 0
    ? `<p style="color:var(--text-3);margin-bottom:1.5rem">No assignments yet.</p>`
    : `<div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
        <table class="data-table">
          <tr><th>Title</th><th>Due Date</th><th>Max Score</th><th>Submissions</th><th>Action</th></tr>
          ${asnRows}
        </table>
      </div>`}

  <div class="section-title">👥 Enrolled Students (${students.length})</div>
  ${students.length === 0
    ? `<p style="color:var(--text-3)">No students enrolled.</p>`
    : `<div class="card" style="padding:0;overflow:hidden">
        <table class="data-table">
          <tr><th>Name</th><th>Email</th><th>Grade</th><th>Remarks</th></tr>
          ${stuRows}
        </table>
      </div>`}`;

  res.send(layout(`${course.course_code} — ${course.course_name}`, body, user));
};

// ─── UPLOAD MATERIAL ─────────────────────────────────────────────────────────
const uploadMaterial = async (req, res) => {
  const courseId = req.params.courseId;
  const redirect = `/teacher/courses/${courseId}`;
  if (!req.file) return res.redirect(`${redirect}?err=No+file+uploaded`);
  const { title, description } = req.body;
  await db.query(
    `INSERT INTO materials (course_id,title,description,file_url,stored_filename,original_filename,file_type,file_size,uploaded_by)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [courseId, title, description||null,
     `/teacher/download/materials/${req.file.filename}`,
     req.file.filename, req.file.originalname,
     req.file.mimetype, req.file.size, req.session.user.id]
  );
  res.redirect(`${redirect}?ok=Material+uploaded+successfully`);
};

// ─── DELETE MATERIAL ──────────────────────────────────────────────────────────
const deleteMaterial = async (req, res) => {
  const [rows] = await db.query('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!rows[0]) return res.redirect('/teacher/dashboard');
  const mat = rows[0];
  if (mat.stored_filename) {
    const fp = path.join(__dirname, '../../uploads/materials', mat.stored_filename);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  await db.query('DELETE FROM materials WHERE id=?', [req.params.id]);
  res.redirect(`/teacher/courses/${mat.course_id}?ok=Material+deleted`);
};

// ─── CREATE ASSIGNMENT ────────────────────────────────────────────────────────
const createAssignment = async (req, res) => {
  const courseId = req.params.courseId;
  const { title, description, due_date, max_score } = req.body;
  await db.query(
    `INSERT INTO assignments (course_id,title,description,due_date,max_score,created_by) VALUES (?,?,?,?,?,?)`,
    [courseId, title, description||null, due_date||null, max_score||100, req.session.user.id]
  );
  res.redirect(`/teacher/courses/${courseId}?ok=Assignment+created`);
};

// ─── VIEW SUBMISSIONS ─────────────────────────────────────────────────────────
const viewSubmissions = async (req, res) => {
  const user = req.session.user;
  const [[assignment]] = await db.query(
    `SELECT a.*,c.course_name,c.id AS course_id FROM assignments a JOIN courses c ON a.course_id=c.id WHERE a.id=?`,
    [req.params.id]
  );
  if (!assignment) return res.status(404).send('Assignment not found');

  const [submissions] = await db.query(`
    SELECT s.*,u.full_name,u.username
    FROM   submissions s JOIN users u ON s.student_id=u.id
    WHERE  s.assignment_id=?
    ORDER  BY s.submitted_at DESC
  `, [req.params.id]);

  const alertMsg = req.query.ok ? `<div class="alert alert-success">✅ ${req.query.ok}</div>` : '';

  const statusColors = { submitted:'var(--warning)', graded:'var(--green)', late:'var(--danger)' };

  const rows = submissions.map(s => `
    <tr>
      <td style="font-weight:500">${s.full_name||s.username}</td>
      <td>${s.original_filename
        ? `<a href="/teacher/download/submissions/${s.stored_filename}"
              class="btn btn-primary" style="padding:.22rem .6rem;font-size:.75rem">
             ⬇ ${s.original_filename.substring(0,20)}${s.original_filename.length>20?'…':''}
           </a>`
        : '—'}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">
        ${new Date(s.submitted_at).toLocaleString('en-MY')}</td>
      <td><span class="badge" style="background:rgba(0,0,0,.2);color:${statusColors[s.status]||'var(--text-3)'};border:1px solid ${statusColors[s.status]||'transparent'}">${s.status}</span></td>
      <td style="font-weight:700;color:${s.score!=null?(s.score>=assignment.max_score*0.5?'var(--green)':'var(--danger)'):'var(--text-3)'}">
        ${s.score!=null?`${s.score} / ${assignment.max_score}`:'—'}</td>
      <td>
        <form method="POST" action="/teacher/submissions/${s.id}/grade"
              style="display:flex;gap:.4rem;align-items:center">
          <input type="number" name="score" value="${s.score||''}"
                 min="0" max="${assignment.max_score}" step="0.5"
                 placeholder="Score" class="form-input" style="width:72px;padding:.25rem .4rem;font-size:.8rem">
          <input name="feedback" value="${s.feedback||''}"
                 placeholder="Feedback" class="form-input" style="width:130px;padding:.25rem .4rem;font-size:.8rem">
          <button class="btn btn-success" style="padding:.25rem .6rem;font-size:.75rem;flex-shrink:0">Save</button>
        </form>
      </td>
    </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Submissions</h1>
      <p class="page-header-sub">${assignment.title} · ${assignment.course_name} · Max: ${assignment.max_score}</p>
    </div>
    <a href="/teacher/courses/${assignment.course_id}" class="btn btn-ghost">← Back</a>
  </div>
  ${alertMsg}
  ${assignment.description ? `<p style="color:var(--text-2);font-size:.86rem;margin-bottom:1rem">${assignment.description}</p>` : ''}
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Student</th><th>File</th><th>Submitted</th>
          <th>Status</th><th>Score</th><th>Grade</th></tr>
      ${submissions.length ? rows : '<tr><td colspan="6" style="color:var(--text-3)">No submissions yet.</td></tr>'}
    </table>
  </div>`;
  res.send(layout(`Submissions: ${assignment.title}`, body, user));
};

// ─── GRADE SUBMISSION ─────────────────────────────────────────────────────────
const gradeSubmission = async (req, res) => {
  const { score, feedback } = req.body;
  const [[sub]] = await db.query('SELECT * FROM submissions WHERE id=?', [req.params.id]);
  if (!sub) return res.redirect('/teacher/dashboard');
  await db.query(
    `UPDATE submissions SET score=?,feedback=?,graded_by=?,graded_at=NOW(),status='graded' WHERE id=?`,
    [score, feedback||null, req.session.user.id, req.params.id]
  );
  res.redirect(`/teacher/assignments/${sub.assignment_id}/submissions?ok=Grade+saved`);
};

// ─── DOWNLOAD FILE (VULN V-03) ────────────────────────────────────────────────
const downloadFile = (req, res) => {
  const { type, filename } = req.params;
  if (!['materials','submissions'].includes(type)) return res.status(400).send('Invalid type');
  const safeFilename = path.basename(filename);
  const filePath = path.join(__dirname, `../../uploads/${type}`, safeFilename);
  if (!fs.existsSync(filePath)) return res.status(404).send('File not found');
  res.download(filePath, safeFilename);
};

module.exports = {
  dashboard, courseDetail,
  uploadMaterial, deleteMaterial,
  createAssignment, viewSubmissions, gradeSubmission,
  downloadFile
};