// MyEduConnect — Parent Portal

const db = require('../config/db');
const he = require('he');

// ─── Layout ───────────────────────────────────────────────────────────────────
const layout = (title, body, user, scripts = '') => `
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Parent Portal</title>
  <link rel="stylesheet" href="/css/theme.css">
  <script src="/js/theme.js"></script>
</head>
<body>
<div class="app-shell">
  <aside class="sidebar">
    <div class="sidebar-brand">
      <span class="logo-text">MyEduConnect</span>
      <span class="logo-sub">Parent Portal</span>
    </div>
    <div class="sidebar-user">
      <div class="user-avatar" style="background:linear-gradient(135deg,#5c3d00,var(--gold))">
        ${(user.full_name || user.username || 'P').charAt(0).toUpperCase()}
      </div>
      <div class="user-info">
        <div class="user-name">${user.full_name || user.username}</div>
        <div class="user-role" style="color:var(--gold)">${user.role}</div>
      </div>
    </div>
    <nav class="sidebar-nav">
  <div class="nav-section-label">Family</div>
  <a href="/parent/dashboard"  class="nav-item"><span class="nav-icon">👨‍👩‍👧</span> My Children</a>

  <div class="nav-section-label" style="margin-top:.5rem">Payments</div>
  <a href="/parent/payments"   class="nav-item"><span class="nav-icon">💳</span> My Payments</a>
  <a href="/catalog"           class="nav-item"><span class="nav-icon">🛒</span> Course Catalog</a>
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
${scripts}
</body></html>`;

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
exports.dashboard = async (req, res) => {
  const user = req.session.user;

  const [announcements] = await db.query(`
    SELECT * FROM announcements
    WHERE target_role IN ('all','parent')
    ORDER BY created_at DESC LIMIT 5
  `);

  const [children] = await db.query(`
    SELECT u.id, u.username, u.full_name, u.email, u.school,
           ps.relationship,
           COUNT(DISTINCT e.course_id) AS course_count,
           COUNT(DISTINCT g.id)        AS grade_count
    FROM   parent_student ps
    JOIN   users u        ON ps.student_id = u.id
    LEFT JOIN enrollments e ON e.student_id = u.id
    LEFT JOIN grades      g ON g.student_id = u.id
    WHERE  ps.parent_id = ?
    GROUP  BY u.id, ps.relationship
  `, [user.id]);

  const annHtml = announcements.length > 0 ? `
  <div style="margin-bottom:1.5rem">
    <div class="section-title">📢 Announcements</div>
    ${announcements.map(a => `
      <div class="announcement">
        <div class="ann-title">${he.encode(a.title)}</div>
        <!-- FIX V-02: encode content to prevent stored XSS -->
        <div class="ann-content">${he.encode(a.content)}</div>
        <div class="ann-meta">${new Date(a.created_at).toLocaleDateString('en-MY')}</div>
      </div>`).join('')}
  </div>` : '';

  const childCards = children.length === 0
    ? `<div class="card" style="text-align:center;padding:2.5rem;color:var(--text-3)">
         No children linked to your account.<br>
         <span style="font-size:.82rem">Please contact the school administrator.</span>
       </div>`
    : `<div class="animate-list">
        ${children.map(c => `
        <div class="course-card">
          <div>
            <div class="cc-code" style="color:var(--gold)">${c.relationship}</div>
            <div class="cc-name">${c.full_name || c.username}</div>
            <div class="cc-meta">
              📚 ${c.course_count} courses &nbsp;·&nbsp;
              📝 ${c.grade_count} grades &nbsp;·&nbsp;
              🏫 ${c.school||'—'}
            </div>
          </div>
          <div style="display:flex;gap:.5rem;flex-shrink:0">
  <a href="/parent/child/${c.id}/subscribe"
     class="btn btn-primary"
     style="font-size:.8rem">🛒 Subscribe</a>
  <a href="/parent/child/${c.id}"
     class="btn btn-gold">View Details →</a>
  <a href="/parent/child/${c.id}/payments"
     class="btn btn-ghost"
     style="font-size:.8rem">💳 Payments</a>
</div>
        </div>`).join('')}
      </div>`;

  const body = `
  <div class="page-header">
    <div><h1 class="page-header-title">My Children</h1>
    <p class="page-header-sub">${children.length} child(ren) linked</p></div>
  </div>
  ${annHtml}
  ${childCards}`;
  res.send(layout('My Children', body, user));
};

exports.childDetail = async (req, res) => {
  const user      = req.session.user;
  const studentId = req.params.studentId;

  // FIX V-07: IDOR – Parent Viewing Any Child
  const [[link]] = await db.query(
    'SELECT id FROM parent_student WHERE parent_id=? AND student_id=?',
    [user.id, studentId]
  );
  if (!link && user.role !== 'admin') {
    return res.status(403).send('This is not your child');
  }
  const [[student]] = await db.query(
    'SELECT id, full_name, username, email, school FROM users WHERE id = ?',
    [studentId]
  );
  if (!student) return res.redirect('/parent/dashboard');

  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name, u.full_name AS teacher_name,
           g.grade, g.remarks
    FROM   enrollments e
    JOIN   courses c ON e.course_id  = c.id
    JOIN   users   u ON c.teacher_id = u.id
    LEFT JOIN grades g ON g.student_id=e.student_id AND g.course_id=c.id
    WHERE  e.student_id = ?
    ORDER  BY c.course_code
  `, [studentId]);

  const [assignments] = await db.query(`
    SELECT a.title, a.due_date, a.max_score,
           c.course_code, c.course_name,
           s.status AS sub_status, s.score AS sub_score,
           s.submitted_at AS sub_date, s.feedback AS sub_feedback
    FROM   enrollments e
    JOIN   courses     c ON e.course_id     = c.id
    JOIN   assignments a ON a.course_id     = c.id
    LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=e.student_id
    WHERE  e.student_id=?
    ORDER  BY a.due_date DESC
  `, [studentId]);

  const graded   = courses.filter(c => c.grade != null);
  const avgGrade = graded.length > 0
    ? (graded.reduce((s, c) => s + parseFloat(c.grade), 0) / graded.length).toFixed(1)
    : '—';
  const submitted = assignments.filter(a => a.sub_status).length;

  const courseRows = courses.map(c => {
    const gradeColor = c.grade==null ? 'var(--text-3)' : c.grade>=50 ? 'var(--green)' : 'var(--danger)';
    return `<tr>
      <td><span class="badge badge-klein">${c.course_code}</span></td>
      <td style="font-weight:500">${c.course_name}</td>
      <td style="color:var(--gold)">${c.teacher_name||'—'}</td>
      <td style="font-weight:700;color:${gradeColor}">${c.grade!=null?c.grade:'—'}</td>
      <td style="color:var(--text-2);font-size:.82rem">${c.remarks||'—'}</td>
    </tr>`;
  }).join('');

  const statusColors = {
    submitted: 'var(--warning)', graded: 'var(--green)', late: 'var(--danger)'
  };
  const assignRows = assignments.map(a => {
    const isPastDue = a.due_date && new Date(a.due_date) < new Date();
    const missing   = isPastDue && !a.sub_status;
    return `<tr>
      <td><span class="badge badge-klein">${a.course_code}</span></td>
      <td style="font-weight:500">${a.title}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;
                 color:${isPastDue?'var(--danger)':'var(--text-3)'}">
        ${a.due_date ? new Date(a.due_date).toLocaleDateString('en-MY') : '—'}
        ${missing ? '<br><span class="badge badge-danger" style="font-size:.68rem">MISSING</span>' : ''}
      </td>
      <td>${a.sub_status
        ? `<span class="badge" style="background:rgba(0,0,0,.2);
                                       color:${statusColors[a.sub_status]||'var(--text-3)'};
                                       border:1px solid ${statusColors[a.sub_status]||'transparent'}">
             ${a.sub_status}
           </span>`
        : `<span style="color:var(--text-3);font-size:.82rem">Not submitted</span>`}</td>
      <td style="font-weight:700;color:${
        a.sub_score!=null ? (a.sub_score>=a.max_score*0.5?'var(--green)':'var(--danger)') : 'var(--text-3)'
      }">${a.sub_score!=null ? `${a.sub_score} / ${a.max_score}` : '—'}</td>
      <td style="color:var(--text-2);font-size:.82rem">${a.sub_feedback||'—'}</td>
    </tr>`;
  }).join('');

  const avgColor = avgGrade === '—'
    ? 'var(--text-3)'
    : parseFloat(avgGrade) >= 50 ? 'var(--green)' : 'var(--danger)';

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">${student.full_name || student.username}</h1>
      <p class="page-header-sub">${student.email||'—'} · ${student.school||'—'}</p>
    </div>
    <div style="display:flex;gap:.5rem">
  <!-- 加这一行 -->
  <a href="/parent/child/${studentId}/subscribe"
     class="btn btn-primary"
     style="padding:.35rem .9rem;font-size:.82rem">
    🛒 Subscribe for Child
  </a>
  <!-- 原有按钮保持不变 -->
  <a href="/parent/child/${studentId}/payments"
     class="btn btn-gold" style="padding:.35rem .9rem;font-size:.82rem">
    💳 View Payments
  </a>
  <a href="/parent/dashboard" class="btn btn-ghost">← My Children</a>
</div>
    <div style="display:flex;gap:.5rem">
      <a href="/parent/child/${studentId}/payments"
         class="btn btn-gold" style="padding:.35rem .9rem;font-size:.82rem">
        💳 View Payments
      </a>
      <a href="/parent/dashboard" class="btn btn-ghost">← My Children</a>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;
              margin-bottom:1.5rem" class="animate-list">
    <div class="stat-card">
      <div class="stat-num">${courses.length}</div>
      <div class="stat-label">Courses Enrolled</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:${avgColor}">${avgGrade}</div>
      <div class="stat-label">Average Grade</div>
    </div>
    <div class="stat-card">
      <div class="stat-num">${submitted}</div>
      <div class="stat-label">of ${assignments.length} Assignments Submitted</div>
    </div>
  </div>

  <div class="section-title">📚 Courses & Grades</div>
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
    <table class="data-table">
      <tr><th>Code</th><th>Course</th><th>Teacher</th><th>Grade</th><th>Remarks</th></tr>
      ${courses.length ? courseRows
        : '<tr><td colspan="5" style="color:var(--text-3)">No courses.</td></tr>'}
    </table>
  </div>

  <div class="section-title">📝 Assignment Submission Status</div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Course</th><th>Assignment</th><th>Due Date</th>
          <th>Status</th><th>Score</th><th>Feedback</th></tr>
      ${assignments.length ? assignRows
        : '<tr><td colspan="6" style="color:var(--text-3)">No assignments.</td></tr>'}
    </table>
  </div>`;

  res.send(layout(student.full_name || student.username, body, user));
};

exports.childPayments = async (req, res) => {
  const user      = req.session.user;
  const studentId = req.params.studentId;

  // FIX V-07: IDOR – Parent Viewing Any Child
  const [[link]] = await db.query(
    'SELECT id FROM parent_student WHERE parent_id=? AND student_id=?',
    [user.id, studentId]
  );
  if (!link && user.role !== 'admin') {
    return res.status(403).send('This is not your child');
  }
  const [[student]] = await db.query(
    'SELECT id, full_name, username FROM users WHERE id = ?',
    [studentId]
  );
  if (!student) return res.redirect('/parent/dashboard');

  const { DURATION_LABELS } = require('./catalogController');

  const [subs] = await db.query(`
    SELECT s.*, c.course_code, c.course_name
    FROM   subscriptions s
    JOIN   courses c ON s.course_id = c.id
    WHERE  s.student_id = ?
    ORDER  BY s.expires_at DESC
  `, [studentId]);

  const [txns] = await db.query(`
    SELECT t.*, c.course_code, c.course_name, p.title AS promo_title
    FROM   payment_transactions t
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.student_id = ?
    ORDER  BY t.created_at DESC
  `, [studentId]);

  const SC = {
    paid:             'var(--green)',
    receipt_uploaded: 'var(--warn)',
    pending:          'var(--text-3)',
    rejected:         'var(--danger)'
  };
  const SL = {
    paid:             'Paid',
    receipt_uploaded: 'Pending Review',
    pending:          'Pending',
    rejected:         'Rejected'
  };

  const activeSubs = subs.filter(
    s => s.status === 'active' && new Date(s.expires_at) > new Date()
  );
  const totalSpent = txns
    .filter(t => t.status === 'paid')
    .reduce((sum, t) => sum + Number(t.amount_myr), 0);
  const pendingCount = txns.filter(t => t.status === 'receipt_uploaded').length;

  const subRows = subs.map(s => {
    const isActive = s.status === 'active' && new Date(s.expires_at) > new Date();
    const daysLeft = Math.max(0,
      Math.ceil((new Date(s.expires_at) - new Date()) / (1000 * 60 * 60 * 24))
    );
    return `<tr>
      <td><span class="badge badge-klein">${s.course_code}</span></td>
      <td style="font-weight:500">${s.course_name}</td>
      <td>${DURATION_LABELS[s.duration] || s.duration}</td>
      <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">
        ${new Date(s.expires_at).toLocaleDateString('en-MY')}
      </td>
      <td>
        <span style="color:${isActive?'var(--green)':'var(--text-3)'};font-weight:600">
          ${isActive ? 'Active' : 'Expired'}
        </span>
        ${isActive
          ? `<br><span style="font-size:.72rem;color:var(--text-3)">${daysLeft}d left</span>`
          : ''}
      </td>
    </tr>`;
  }).join('');

  const txnRows = txns.map(t => `
  <tr>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      ${t.transaction_ref}
    </td>
    <td style="font-weight:500">
      ${t.course_name
        ? `<span class="badge badge-klein" style="margin-right:.3rem">${t.course_code}</span>${t.course_name}`
        : (t.promo_title || '—')}
    </td>
    <td>${DURATION_LABELS[t.duration] || t.duration}</td>
    <td style="font-weight:700;color:var(--gold)">RM ${Number(t.amount_myr).toFixed(2)}</td>
    <td>${t.payment_method === 'card' ? '💳 Card' : '🏦 Bank Transfer'}</td>
    <td>
      <span style="color:${SC[t.status]||'var(--text-3)'};font-weight:600">
        ${SL[t.status] || t.status}
      </span>
    </td>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      ${new Date(t.created_at).toLocaleDateString('en-MY')}
    </td>
  </tr>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">${student.full_name || student.username}</h1>
      <p class="page-header-sub">Payment & Subscription Overview</p>
    </div>
    <div style="display:flex;gap:.5rem">
      <a href="/parent/child/${studentId}" class="btn btn-ghost">← Academic View</a>
      <a href="/parent/dashboard" class="btn btn-ghost">My Children</a>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;
              margin-bottom:1.5rem" class="animate-list">
    <div class="stat-card">
      <div class="stat-num">${activeSubs.length}</div>
      <div class="stat-label">Active Subscriptions</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:var(--gold)">
        RM ${totalSpent.toFixed(2)}
      </div>
      <div class="stat-label">Total Paid</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:${pendingCount>0?'var(--warn)':'var(--text-3)'}">
        ${pendingCount}
      </div>
      <div class="stat-label">Pending Review</div>
    </div>
  </div>

  <div class="section-title">🔓 Subscriptions (${subs.length})</div>
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
    <table class="data-table">
      <tr><th>Course</th><th>Name</th><th>Duration</th>
          <th>Expires</th><th>Status</th></tr>
      ${subRows.length ? subRows
        : '<tr><td colspan="5" style="color:var(--text-3)">No subscriptions.</td></tr>'}
    </table>
  </div>

  <div class="section-title">💳 Payment History (${txns.length})</div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Ref</th><th>Item</th><th>Duration</th>
          <th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr>
      ${txnRows.length ? txnRows
        : '<tr><td colspan="7" style="color:var(--text-3)">No payment history.</td></tr>'}
    </table>
  </div>`;

  res.send(layout(`Payments — ${student.full_name || student.username}`, body, user));
}

// ─── ALL CHILDREN PAYMENTS OVERVIEW ──────────────────────────────────────────
exports.myPayments = async (req, res) => {
  const user = req.session.user;
  const { DURATION_LABELS } = require('./catalogController');

  // Get all children
  const [children] = await db.query(`
    SELECT u.id, u.full_name, u.username, ps.relationship
    FROM   parent_student ps
    JOIN   users u ON ps.student_id = u.id
    WHERE  ps.parent_id = ?
    ORDER  BY u.full_name
  `, [user.id]);

  const childIds = children.map(c => c.id);
  if (childIds.length === 0) {
    const body = `
    <div class="page-header">
      <h1 class="page-header-title">My Payments</h1>
    </div>
    <div class="card" style="text-align:center;padding:2.5rem;color:var(--text-3)">
      No children linked to your account.
    </div>`;
    return res.send(layout('My Payments', body, user));
  }

  const placeholders = childIds.map(() => '?').join(',');

  // All transactions for all children
  const [txns] = await db.query(`
    SELECT t.*,
           u.full_name AS student_name, u.username AS student_username,
           c.course_code, c.course_name,
           p.title AS promo_title
    FROM   payment_transactions t
    JOIN   users u        ON t.student_id    = u.id
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.student_id IN (${placeholders})
    ORDER  BY t.created_at DESC
  `, childIds);

  // Stats
  const totalSpent = txns
    .filter(t => t.status === 'paid')
    .reduce((s, t) => s + Number(t.amount_myr), 0);
  const pending = txns.filter(t => t.status === 'receipt_uploaded').length;

  const SC = {
    paid:             'var(--green)',
    receipt_uploaded: 'var(--warn)',
    pending:          'var(--text-3)',
    rejected:         'var(--danger)'
  };
  const SL = {
    paid:             'Paid',
    receipt_uploaded: 'Pending Review',
    pending:          'Pending',
    rejected:         'Rejected'
  };

  const rows = txns.map(t => `
  <tr>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      ${t.transaction_ref}
    </td>
    <td style="font-weight:500">
      ${t.student_name || t.student_username}
    </td>
    <td>
      ${t.course_name
        ? `<span class="badge badge-klein" style="margin-right:.3rem">${t.course_code}</span>${t.course_name}`
        : (t.promo_title || '—')}
    </td>
    <td>${DURATION_LABELS[t.duration] || t.duration}</td>
    <td style="font-weight:700;color:var(--gold)">RM ${Number(t.amount_myr).toFixed(2)}</td>
    <td>${t.payment_method === 'card' ? '💳 Card' : '🏦 Bank Transfer'}</td>
    <td><span style="color:${SC[t.status]||'var(--text-3)'};font-weight:600">
      ${SL[t.status] || t.status}
    </span></td>
    <td style="font-family:var(--font-mono);font-size:.75rem;color:var(--text-3)">
      ${new Date(t.created_at).toLocaleDateString('en-MY')}
    </td>
  </tr>`).join('');

  const childLinks = children.map(c =>
    `<a href="/parent/child/${c.id}/subscribe"
        class="btn btn-primary" style="padding:.3rem .75rem;font-size:.8rem">
       🛒 ${c.full_name || c.username}
     </a>`
  ).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">My Payments</h1>
      <p class="page-header-sub">All transactions for your ${children.length} child(ren)</p>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;
              margin-bottom:1.5rem" class="animate-list">
    <div class="stat-card">
      <div class="stat-num">${txns.length}</div>
      <div class="stat-label">Total Transactions</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:var(--gold)">RM ${totalSpent.toFixed(2)}</div>
      <div class="stat-label">Total Paid</div>
    </div>
    <div class="stat-card">
      <div class="stat-num" style="color:${pending > 0 ? 'var(--warn)' : 'var(--text-3)'}">
        ${pending}
      </div>
      <div class="stat-label">Pending Review</div>
    </div>
  </div>

  <div class="card" style="margin-bottom:1.2rem;padding:1rem">
    <div style="font-size:.75rem;color:var(--text-3);margin-bottom:.6rem;
                font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.08em">
      Quick Subscribe
    </div>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap">${childLinks}</div>
  </div>

  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr>
        <th>Ref</th><th>Child</th><th>Course</th><th>Duration</th>
        <th>Amount</th><th>Method</th><th>Status</th><th>Date</th>
      </tr>
      ${rows.length ? rows
        : '<tr><td colspan="8" style="color:var(--text-3)">No transactions yet.</td></tr>'}
    </table>
  </div>`;

  res.send(layout('My Payments', body, user));
};

// ─── CHILD SELECT PAGE ────────────────────────────────────────────────────────
// Parent arrived from catalog — needs to pick which child to subscribe
// ─── CHILD SELECT PAGE ────────────────────────────────────────────────────────
// Parent arrived from catalog — needs to pick which child to subscribe
exports.childSelect = async (req, res) => {
  const user        = req.session.user;
  const courseId    = req.query.course_id    || null;
  const promotionId = req.query.promotion_id || null;
  const duration    = req.query.duration     || null;

  const [children] = await db.query(`
    SELECT u.id, u.full_name, u.username, ps.relationship
    FROM   parent_student ps
    JOIN   users u ON ps.student_id = u.id
    WHERE  ps.parent_id = ?
    ORDER  BY u.full_name
  `, [user.id]);

  if (children.length === 0) {
    return res.redirect('/parent/dashboard');
  }

  const { DURATION_LABELS } = require('./catalogController');

  // Build what they're subscribing to
  let itemLabel = '—';
  if (courseId && duration) {
    const [[c]] = await db.query(
      `SELECT course_code, course_name FROM courses WHERE id = ?`, [courseId]
    );
    if (c) itemLabel = `${c.course_code} — ${c.course_name} · ${DURATION_LABELS[duration] || duration}`;
  } else if (promotionId) {
    const [[p]] = await db.query(
      `SELECT title, duration FROM promotions WHERE id = ?`, [promotionId]
    );
    if (p) itemLabel = `${p.title} · ${DURATION_LABELS[p.duration] || p.duration}`;
  }

  // Build query string to pass forward to checkout
  const forwardQs = courseId && duration
    ? `course_id=${courseId}&duration=${duration}`
    : `promotion_id=${promotionId}`;

  const childCards = children.map(c => `
  <a href="/parent/payments/checkout?student_id=${c.id}&${forwardQs}"
     style="text-decoration:none">
    <div class="course-card" style="cursor:pointer">
      <div>
        <div class="cc-code" style="color:var(--gold)">${c.relationship}</div>
        <div class="cc-name">${c.full_name || c.username}</div>
        <div class="cc-meta">Click to subscribe this child</div>
      </div>
      <span class="btn btn-primary" style="flex-shrink:0">Select →</span>
    </div>
  </a>`).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Select Child</h1>
      <p class="page-header-sub">Choose which child to subscribe to:<br>
        <strong style="color:var(--gold)">${itemLabel}</strong>
      </p>
    </div>
    <a href="/catalog" class="btn btn-ghost">← Back to Catalog</a>
  </div>
  <div class="animate-list">${childCards}</div>`;

  res.send(layout('Select Child', body, user));
};

// ─── SUBSCRIBE FOR CHILD — show available courses + pricing ───────────────────
exports.subscribePage = async (req, res) => {
  const user      = req.session.user;
  const studentId = req.params.studentId;

  // Verify this student is actually this parent's child
  const [[link]] = await db.query(
    `SELECT id FROM parent_student
     WHERE parent_id = ? AND student_id = ?`,
    [user.id, studentId]
  );
  if (!link) return res.redirect('/parent/dashboard');

  const [[student]] = await db.query(
    `SELECT id, full_name, username FROM users WHERE id = ? AND role = 'student'`,
    [studentId]
  );
  if (!student) return res.redirect('/parent/dashboard');

  const { DURATION_LABELS } = require('./catalogController');
  const DURATIONS = ['1_month', '3_months', '5_months', '1_year'];

  // Get all published courses with pricing
  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name,
           c.preview_description, c.description, c.is_free,
           u.full_name AS teacher_name
    FROM   courses c
    LEFT JOIN users u ON c.teacher_id = u.id
    WHERE  c.is_published = TRUE
    ORDER  BY c.course_code
  `);

  const [allPricing] = await db.query(
    `SELECT course_id, duration, price_myr FROM course_pricing WHERE is_active = TRUE`
  );
  const priceMap = {};
  allPricing.forEach(p => {
    if (!priceMap[p.course_id]) priceMap[p.course_id] = {};
    priceMap[p.course_id][p.duration] = p.price_myr;
  });

  // Check which courses child is already actively subscribed to
  const [activeSubs] = await db.query(`
    SELECT course_id FROM subscriptions
    WHERE  student_id = ? AND status = 'active' AND expires_at > NOW()
  `, [studentId]);
  const subscribedCourseIds = new Set(activeSubs.map(s => s.course_id));

  const alertMsg = req.query.ok
    ? `<div class="alert alert-success">✅ ${req.query.ok}</div>`
    : req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';

  const courseCards = courses.map(c => {
    const prices   = priceMap[c.id] || {};
    const isSubbed = subscribedCourseIds.has(c.id);
    const minPrice = Object.values(prices).length
      ? Math.min(...Object.values(prices))
      : null;

    const priceRows = DURATIONS.map(d => {
      const p = prices[d];
      if (!p) return '';
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;
                    padding:.35rem 0;border-bottom:1px solid var(--border)">
          <span style="font-size:.82rem;color:var(--text-2)">${DURATION_LABELS[d]}</span>
          <div style="display:flex;align-items:center;gap:.6rem">
            <span style="font-weight:700;color:var(--gold)">RM ${Number(p).toFixed(2)}</span>
            ${isSubbed
              ? ''
              : `<a href="/parent/payments/checkout?student_id=${studentId}&course_id=${c.id}&duration=${d}"
                    class="btn btn-primary"
                    style="padding:.22rem .6rem;font-size:.74rem">
                   Subscribe →
                 </a>`}
          </div>
        </div>`;
    }).filter(Boolean).join('');

    return `
    <div class="card" style="border-top:3px solid ${isSubbed ? 'var(--green)' : 'var(--klein)'}">
      <div style="display:flex;justify-content:space-between;
                  align-items:flex-start;margin-bottom:.7rem">
        <div>
          <div style="font-family:var(--font-mono);font-size:.72rem;
                      color:var(--gold);margin-bottom:.2rem">
            ${c.course_code}
          </div>
          <div style="font-weight:600;font-size:.92rem">${c.course_name}</div>
          <div style="font-size:.78rem;color:var(--text-3);margin-top:.15rem">
            👨‍🏫 ${c.teacher_name || '—'}
          </div>
        </div>
        ${isSubbed
          ? '✅ Subscribed'
          : c.is_free
          ? 'FREE'
          : minPrice
          ? `<span style="color:var(--gold);font-size:.82rem">From RM ${Number(minPrice).toFixed(2)}</span>`
          : ''}
      </div>
      <p style="font-size:.8rem;color:var(--text-2);margin-bottom:.7rem">
        ${c.preview_description || c.description || 'No description.'}
      </p>
      ${isSubbed
        ? '<p style="font-size:.82rem;color:var(--green)">✅ Your child already has an active subscription.</p>'
        : c.is_free
        ? '<p style="font-size:.82rem;color:var(--green)">This course is free — no subscription needed.</p>'
        : priceRows
        ? `<div style="border-top:1px solid var(--border);padding-top:.6rem">${priceRows}</div>`
        : '<p style="font-size:.82rem;color:var(--text-3)">Pricing not yet available.</p>'}
    </div>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Subscribe for ${student.full_name || student.username}</h1>
      <p class="page-header-sub">Choose a course and subscription plan</p>
    </div>
    <a href="/parent/child/${studentId}" class="btn btn-ghost">← Back</a>
  </div>
  ${alertMsg}
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:1rem">
    ${courseCards}
  </div>`;

  res.send(layout(`Subscribe — ${student.full_name || student.username}`, body, user));
};

// ─── PARENT CHECKOUT PAGE ─────────────────────────────────────────────────────
// Parent pays on behalf of child — student_id in query string
exports.parentCheckout = async (req, res) => {
  const user        = req.session.user;
  const studentId   = req.query.student_id;
  const courseId    = req.query.course_id    || null;
  const promotionId = req.query.promotion_id || null;
  const duration    = req.query.duration     || null;

  // Verify parent-child relationship
  const [[link]] = await db.query(
    `SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ?`,
    [user.id, studentId]
  );
  if (!link) return res.redirect('/parent/dashboard');

  const [[student]] = await db.query(
    `SELECT id, full_name, username FROM users WHERE id = ?`, [studentId]
  );
  if (!student) return res.redirect('/parent/dashboard');

  const { DURATION_LABELS, DURATION_DAYS } = require('./catalogController');

  // ── Resolve item: course OR promotion ────────────────────────────────────
  let itemName, itemAmount, itemDuration, hiddenFields, backUrl;

  if (promotionId) {
    const [[promo]] = await db.query(
      `SELECT id, title, price_myr, duration FROM promotions
       WHERE id = ? AND is_active = TRUE`, [promotionId]
    );
    if (!promo) return res.redirect('/catalog/promotions');

    const [promoCourses] = await db.query(`
      SELECT c.course_code, c.course_name
      FROM   promotion_courses pc
      JOIN   courses c ON pc.course_id = c.id
      WHERE  pc.promotion_id = ?
    `, [promotionId]);

    itemName     = promo.title;
    itemAmount   = Number(promo.price_myr);
    itemDuration = promo.duration;
    backUrl      = '/catalog/promotions';
    hiddenFields = `
      <input type="hidden" name="student_id"   value="${studentId}">
      <input type="hidden" name="promotion_id" value="${promotionId}">
      <input type="hidden" name="duration"     value="${promo.duration}">
      <input type="hidden" name="amount"       value="${promo.price_myr}">`;

  } else {
    const [[pricing]] = await db.query(`
      SELECT cp.price_myr, c.course_name, c.course_code
      FROM   course_pricing cp JOIN courses c ON cp.course_id = c.id
      WHERE  cp.course_id = ? AND cp.duration = ? AND cp.is_active = TRUE
    `, [courseId, duration]);
    if (!pricing) return res.redirect(`/parent/child/${studentId}/subscribe`);

    itemName     = `${pricing.course_code} — ${pricing.course_name}`;
    itemAmount   = Number(pricing.price_myr);
    itemDuration = duration;
    backUrl      = `/parent/child/${studentId}/subscribe`;
    hiddenFields = `
      <input type="hidden" name="student_id" value="${studentId}">
      <input type="hidden" name="course_id"  value="${courseId}">
      <input type="hidden" name="duration"   value="${duration}">
      <input type="hidden" name="amount"     value="${pricing.price_myr}">`;
  }

  const alertMsg = req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';

  const body = `
  <div style="max-width:580px;margin:0 auto">
    <div class="page-header">
      <div>
        <h1 class="page-header-title">Checkout</h1>
        <p class="page-header-sub">Paying for: ${student.full_name || student.username}</p>
      </div>
      <a href="${backUrl}" class="btn btn-ghost">← Back</a>
    </div>
    ${alertMsg}

    <div class="card" style="margin-bottom:1.2rem;border-top:3px solid var(--gold)">
      <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;
                  color:var(--text-3);font-family:var(--font-mono);margin-bottom:.5rem">
        Order Summary
      </div>
      <div style="font-weight:600;font-size:.95rem;margin-bottom:.2rem">${itemName}</div>
      <div style="font-size:.82rem;color:var(--text-2);margin-bottom:.5rem">
        For: <strong style="color:var(--text)">${student.full_name || student.username}</strong>
        &nbsp;·&nbsp; Duration: ${DURATION_LABELS[itemDuration] || itemDuration}
      </div>
      <div style="font-size:1.4rem;font-weight:700;color:var(--gold)">
        RM ${itemAmount.toFixed(2)}
      </div>
    </div>

    <div style="display:flex;gap:.6rem;margin-bottom:1.2rem">
      <button id="tab-card"
              style="flex:1;padding:.55rem;border-radius:var(--radius-sm);
                     font-size:.85rem;font-weight:500;cursor:pointer;
                     border:2px solid var(--klein);background:rgba(0,47,167,.15);
                     color:var(--text);font-family:var(--font-body)">
        💳 Card Payment
      </button>
      <button id="tab-bank"
              style="flex:1;padding:.55rem;border-radius:var(--radius-sm);
                     font-size:.85rem;font-weight:500;cursor:pointer;
                     border:2px solid var(--border);background:var(--surface2);
                     color:var(--text-2);font-family:var(--font-body)">
        🏦 Bank Transfer
      </button>
    </div>

    <div id="panel-card">
      <div class="card" style="padding:1.4rem">
        <form method="POST" action="/parent/payments/checkout/card">
          ${hiddenFields}
          <div class="form-group">
            <label class="form-label">Card Number</label>
            <input class="form-input" id="card_number" name="card_number" maxlength="19"
                   placeholder="1234 5678 9012 3456"
                   style="font-family:var(--font-mono);letter-spacing:.1em"
                   required>
          </div>
          <div class="form-group">
            <label class="form-label">Card Holder Name</label>
            <input class="form-input" name="card_holder"
                   placeholder="Name as on card" required>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:.8rem">
            <div class="form-group">
              <label class="form-label">Expiry (MM/YY)</label>
              <input class="form-input" id="expiry" name="expiry" maxlength="5"
                     placeholder="MM/YY" style="font-family:var(--font-mono)"
                     required>
            </div>
            <div class="form-group">
              <label class="form-label">CVV</label>
              <input class="form-input" name="cvv" maxlength="3"
                     type="password" style="font-family:var(--font-mono)"
                     placeholder="123" required>
            </div>
          </div>
          <div style="background:rgba(34,197,94,.06);border:1px solid rgba(34,197,94,.2);
                      border-radius:var(--radius-sm);padding:.65rem .9rem;
                      font-size:.78rem;color:var(--text-2);margin:.8rem 0">
            🔒 Mock payment — no real card data is processed.
          </div>
          <button class="btn btn-primary" type="submit"
                  style="width:100%;padding:.65rem;font-size:.9rem;font-weight:600">
            Pay RM ${itemAmount.toFixed(2)} for ${student.full_name || student.username}
          </button>
        </form>
      </div>
    </div>

    <div id="panel-bank" style="display:none">
      <div class="card" style="padding:1.4rem">
        <div style="background:rgba(0,47,167,.08);border:1px solid rgba(0,47,167,.3);
                    border-radius:var(--radius-sm);padding:1rem 1.1rem;margin-bottom:1.1rem">
          <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;
                      color:var(--text-3);font-family:var(--font-mono);margin-bottom:.6rem">
            Transfer to this account
          </div>
          <div style="display:flex;flex-direction:column;gap:.35rem;font-size:.84rem">
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--text-3)">Bank</span>
              <span style="font-weight:600">Maybank (Malayan Banking)</span></div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--text-3)">Account Name</span>
              <span style="font-weight:600">MyEduConnect Sdn Bhd</span></div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--text-3)">Account No.</span>
              <span style="font-family:var(--font-mono);font-weight:600">5621 4830 1234</span></div>
            <div style="display:flex;justify-content:space-between;
                        border-top:1px solid var(--border);padding-top:.35rem;margin-top:.2rem">
              <span style="color:var(--text-3)">Amount</span>
              <span style="font-weight:700;color:var(--gold)">RM ${itemAmount.toFixed(2)}</span></div>
          </div>
        </div>
        <form method="POST" action="/parent/payments/checkout/bank"
              enctype="multipart/form-data">
          ${hiddenFields}
          <div class="form-group">
            <label class="form-label">Your Bank Name</label>
            <input class="form-input" name="bank_name"
                   placeholder="e.g. Maybank, CIMB, Public Bank" required>
          </div>
          <div class="form-group">
            <label class="form-label">Upload Receipt (JPG, PNG or PDF — max 5MB)</label>
            <input class="form-input" type="file" name="receipt"
                   accept=".jpg,.jpeg,.png,.pdf" required>
          </div>
          <button class="btn btn-gold" type="submit"
                  style="width:100%;padding:.65rem;font-size:.9rem;font-weight:600">
            Submit Receipt for Review
          </button>
        </form>
      </div>
    </div>

  </div>`;

  res.send(layout('Checkout', body, user, '<script src="/js/checkout.js"></script>'));
};

// ─── PROCESS PARENT CARD ──────────────────────────────────────────────────────
exports.parentProcessCard = async (req, res) => {
  const user = req.session.user;
  const { student_id, course_id, promotion_id, duration, card_number, card_holder } = req.body;

  const [[link]] = await db.query(
    `SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ?`,
    [user.id, student_id]
  );
  if (!link) return res.redirect('/parent/dashboard');

  const { DURATION_DAYS } = require('./catalogController');

  // FIX V-10: Resolve price from DB, never trust client-submitted amount
  let finalAmount;
  if (promotion_id) {
    const [[promo]] = await db.query(
      `SELECT price_myr FROM promotions WHERE id = ? AND is_active = TRUE`, [promotion_id]
    );
    if (!promo) return res.redirect('/parent/dashboard');
    finalAmount = Number(promo.price_myr);
  } else {
    const [[pricing]] = await db.query(
      `SELECT price_myr FROM course_pricing WHERE course_id = ? AND duration = ? AND is_active = TRUE`,
      [course_id, duration]
    );
    if (!pricing) return res.redirect('/parent/dashboard');
    finalAmount = Number(pricing.price_myr);
  }
  const today   = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const [[{cnt}]] = await db.query(
    `SELECT COUNT(*) AS cnt FROM payment_transactions WHERE DATE(created_at) = CURDATE()`
  );
  const txnRef = `TXN-${today}-${String(cnt + 1).padStart(6,'0')}`;
  const last4  = (card_number || '').replace(/\s/g,'').slice(-4) || '0000';

  try {
    await db.query(`
      INSERT INTO payment_transactions
        (transaction_ref, student_id, course_id, promotion_id, duration,
         amount_myr, payment_method, status, card_last4, card_holder, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, 'card', 'paid', ?, ?, NOW())
    `, [
      txnRef, student_id,
      course_id    || null,
      promotion_id || null,
      duration, finalAmount, last4, card_holder || null
    ]);

    // Create subscriptions for child
    const days    = DURATION_DAYS[duration] || 30;
    const now     = new Date();
    const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    if (promotion_id) {
      // Bundle: subscribe child to all courses in promotion
      const [promoCourses] = await db.query(
        `SELECT course_id FROM promotion_courses WHERE promotion_id = ?`, [promotion_id]
      );
      for (const { course_id: cid } of promoCourses) {
        await db.query(`
          INSERT INTO subscriptions
            (student_id, course_id, duration, starts_at, expires_at, status)
          VALUES (?, ?, ?, ?, ?, 'active')
        `, [student_id, cid, duration, now, expires]);
        await db.query(
          'INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)',
          [student_id, cid]
        );
      }
    } else {
      await db.query(`
        INSERT INTO subscriptions
          (student_id, course_id, duration, starts_at, expires_at, status)
        VALUES (?, ?, ?, ?, ?, 'active')
      `, [student_id, course_id, duration, now, expires]);
      await db.query(
        'INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)',
        [student_id, course_id]
      );
    }

    res.redirect(`/parent/child/${student_id}/payments?ok=Subscription+activated+for+your+child`);
  } catch(err) {
    res.redirect(`/parent/payments?err=${encodeURIComponent(err.message)}`);
  }
};

// ─── PROCESS PARENT BANK TRANSFER ────────────────────────────────────────────
exports.parentProcessBank = async (req, res) => {
  const user = req.session.user;
  const { student_id, course_id, promotion_id, duration, bank_name } = req.body;

  const [[link]] = await db.query(
    `SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ?`,
    [user.id, student_id]
  );
  if (!link) return res.redirect('/parent/dashboard');
  if (!req.file) return res.redirect(
    `/parent/payments/checkout?student_id=${student_id}` +
    (promotion_id ? `&promotion_id=${promotion_id}` : `&course_id=${course_id}&duration=${duration}`) +
    `&err=Receipt+required`
  );

  const today = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const [[{cnt}]] = await db.query(
    `SELECT COUNT(*) AS cnt FROM payment_transactions WHERE DATE(created_at) = CURDATE()`
  );
  const txnRef = `TXN-${today}-${String(cnt + 1).padStart(6,'0')}`;

  // FIX V-10: Resolve price from DB, never trust client-submitted amount
  let finalAmount;
  if (promotion_id) {
    const [[promo]] = await db.query(
      `SELECT price_myr FROM promotions WHERE id = ? AND is_active = TRUE`, [promotion_id]
    );
    if (!promo) return res.redirect('/parent/dashboard');
    finalAmount = Number(promo.price_myr);
  } else {
    const [[pricing]] = await db.query(
      `SELECT price_myr FROM course_pricing WHERE course_id = ? AND duration = ? AND is_active = TRUE`,
      [course_id, duration]
    );
    if (!pricing) return res.redirect('/parent/dashboard');
    finalAmount = Number(pricing.price_myr);
  }

  const errQs = `/parent/payments/checkout?student_id=${student_id}` +
    (promotion_id ? `&promotion_id=${promotion_id}` : `&course_id=${course_id}&duration=${duration}`);

  try {
    await db.query(`
      INSERT INTO payment_transactions
        (transaction_ref, student_id, course_id, promotion_id, duration,
         amount_myr, payment_method, status,
         bank_name, receipt_filename, receipt_original)
      VALUES (?, ?, ?, ?, ?, ?, 'bank_transfer', 'receipt_uploaded', ?, ?, ?)
    `, [
      txnRef, student_id,
      course_id    || null,
      promotion_id || null,
      duration, finalAmount,
      bank_name || null, req.file.filename, req.file.originalname
    ]);
    res.redirect(
      `/parent/child/${student_id}/payments` +
      `?ok=Receipt+submitted.+Access+will+be+granted+after+admin+approval.`
    );
  } catch (err) {
    res.redirect(`${errQs}&err=${encodeURIComponent(err.message)}`);
  }
};