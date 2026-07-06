// src/controllers/catalogController.js
const db = require('../config/db');
const he = require('he');

// ─── Shared helpers ───────────────────────────────────────────────────────────
const DURATION_LABELS = {
  '1_month':  '1 Month',
  '3_months': '3 Months',
  '5_months': '5 Months',
  '1_year':   '1 Year'
};

// Given a duration string, return how many days to add for expires_at
const DURATION_DAYS = {
  '1_month':  30,
  '3_months': 90,
  '5_months': 150,
  '1_year':   365
};

// Builds the correct CTA button depending on who's logged in
const subscribeBtn = (user, courseId, duration, isSubscribed, style = '') => {
  if (!user) {
    return `<a href="/login" class="btn btn-ghost" ${style}>Login to Subscribe</a>`;
  }
  if (user.role === 'student') {
    if (isSubscribed) {
      return `<a href="/student/courses/${courseId}" class="btn btn-success" ${style}>✅ Access Course</a>`;
    }
    return `<a href="/student/payments/checkout?course_id=${courseId}&duration=${duration}"
               class="btn btn-primary" ${style}>Subscribe →</a>`;
  }
  if (user.role === 'parent') {
    return `<a href="/parent/child-select?course_id=${courseId}&duration=${duration}"
               class="btn btn-gold" ${style}>Subscribe for Child →</a>`;
  }
  // teacher / admin
  return `<span style="font-size:.8rem;color:var(--text-3)">Staff account</span>`;
};

const promotionBtn = (user, promotionId, style = '') => {
  if (!user) {
    return `<a href="/login" class="btn btn-ghost" ${style}>Login to Subscribe</a>`;
  }
  if (user.role === 'student') {
    return `<a href="/student/payments/checkout?promotion_id=${promotionId}"
               class="btn btn-gold" ${style}>Get This Bundle →</a>`;
  }
  if (user.role === 'parent') {
    return `<a href="/parent/child-select?promotion_id=${promotionId}"
               class="btn btn-gold" ${style}>Get for Child →</a>`;
  }
  return `<span style="font-size:.8rem;color:var(--text-3)">Staff account</span>`;
};

// Check if a student has an active subscription for a course
const hasActiveSubscription = async (studentId, courseId) => {
  const [[row]] = await db.query(`
    SELECT id FROM subscriptions
    WHERE  student_id = ? AND course_id = ?
    AND    status = 'active'
    AND    expires_at > NOW()
    LIMIT  1
  `, [studentId, courseId]);
  return !!row;
};

module.exports.DURATION_LABELS      = DURATION_LABELS;
module.exports.DURATION_DAYS        = DURATION_DAYS;
module.exports.hasActiveSubscription = hasActiveSubscription;

// ─── Shared layout (public — no sidebar) ──────────────────────────────────────
const layout = (title, body, user) => `
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — MyEduConnect</title>
  <link rel="stylesheet" href="/css/theme.css">
  <script src="/js/theme.js"></script>
  <style>
    body { margin-left: 0 !important; }
    .catalog-topbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: .8rem 2rem;
      display: flex; align-items: center;
      justify-content: space-between;
      position: sticky; top: 0; z-index: 50;
      backdrop-filter: blur(12px);
    }
    .catalog-brand {
      font-family: var(--font-display); font-size: 1rem;
      font-weight: 700; letter-spacing: .06em;
      background: linear-gradient(135deg, var(--klein-light), var(--gold));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .catalog-nav { display: flex; align-items: center; gap: .8rem; }
    .catalog-body { max-width: 1100px; margin: 0 auto; padding: 2rem; }
  </style>
</head>
<body>
  <div class="catalog-topbar">
    <a href="/catalog" style="text-decoration:none">
      <div class="catalog-brand">MyEduConnect</div>
    </a>
    <nav class="catalog-nav">
      <a href="/catalog/promotions" class="btn btn-gold"
         style="padding:.3rem .8rem;font-size:.82rem">🎁 Promotions</a>
      ${user
        ? `<a href="/dashboard" class="btn btn-ghost"
               style="padding:.3rem .8rem;font-size:.82rem">My Dashboard</a>
           <a href="/logout" class="btn btn-ghost"
               style="padding:.3rem .8rem;font-size:.82rem;color:var(--danger)">Logout</a>`
        : `<a href="/login"    class="btn btn-ghost"
               style="padding:.3rem .8rem;font-size:.82rem">Sign In</a>
           <a href="/register" class="btn btn-primary"
               style="padding:.3rem .8rem;font-size:.82rem">Register</a>`}
      <button class="theme-toggle" id="themeToggle"></button>
    </nav>
  </div>
  <div class="catalog-body">
    ${body}
  </div>
</body></html>`;

// ─── CATALOG INDEX ────────────────────────────────────────────────────────────
// Lists all published courses with pricing preview
exports.index = async (req, res) => {
  const user = req.session.user || null;

  const [courses] = await db.query(`
    SELECT c.id, c.course_code, c.course_name,
           c.description, c.preview_description, c.is_free,
           u.full_name AS teacher_name,
           MIN(p.price_myr) AS min_price,
           COUNT(DISTINCT e.student_id) AS enrolled_count
    FROM   courses c
    LEFT JOIN users         u ON c.teacher_id = u.id
    LEFT JOIN course_pricing p ON p.course_id = c.id AND p.is_active = TRUE
    LEFT JOIN enrollments   e ON e.course_id  = c.id
    WHERE  c.is_published = TRUE
    GROUP  BY c.id
    ORDER  BY c.course_code
  `);

  // If logged in as student, check which courses they're subscribed to
  let subscribedIds = [];
  if (user && user.role === 'student') {
    const [subs] = await db.query(`
      SELECT DISTINCT course_id FROM subscriptions
      WHERE  student_id = ? AND status = 'active' AND expires_at > NOW()
    `, [user.id]);
    subscribedIds = subs.map(s => s.course_id);
  }

  const [promos] = await db.query(`
    SELECT p.id, p.title, p.price_myr, p.duration,
           COUNT(pc.course_id) AS course_count
    FROM   promotions p
    JOIN   promotion_courses pc ON pc.promotion_id = p.id
    WHERE  p.is_active = TRUE
    AND    (p.valid_until IS NULL OR p.valid_until >= CURDATE())
    GROUP  BY p.id
    ORDER  BY p.price_myr
    LIMIT  3
  `);

  const courseCards = courses.map(c => {
    const isSubscribed = subscribedIds.includes(c.id);
    const priceDisplay = c.is_free
      ? '<span style="color:var(--green);font-weight:700">FREE</span>'
      : c.min_price
      ? `<span style="color:var(--gold);font-weight:700">From RM ${Number(c.min_price).toFixed(2)}</span>`
      : '<span style="color:var(--text-3)">Pricing TBA</span>';
    const ctaBtn = isSubscribed
  ? `<a href="/student/courses/${c.id}"
        class="btn btn-success" style="width:100%;justify-content:center">
       ✅ Access Course
     </a>`
  : `<a href="/catalog/course/${c.id}"
        class="btn btn-primary" style="width:100%;justify-content:center">
       ${c.is_free ? 'Enroll Free →' : 'View Plans →'}
     </a>`;
    return `
    <div class="card" style="display:flex;flex-direction:column;gap:.8rem;
                              border-top:3px solid var(--klein)">
      <div>
        <div style="font-family:var(--font-mono);font-size:.72rem;
                    color:var(--gold);margin-bottom:.25rem">
          ${c.course_code}
          ${isSubscribed ? '<span class="badge badge-success" style="margin-left:.4rem">SUBSCRIBED</span>' : ''}
          ${c.is_free    ? '<span class="badge badge-success" style="margin-left:.4rem">FREE</span>' : ''}
        </div>
        <h3 style="font-family:var(--font-display);font-size:.95rem;
                   color:var(--text);margin:0;border:none;padding:0">
          ${c.course_name}
        </h3>
        <p style="font-size:.8rem;color:var(--text-2);margin:.4rem 0 0">
          👨‍🏫 ${c.teacher_name || '—'} &nbsp;·&nbsp;
          👥 ${c.enrolled_count} enrolled
        </p>
      </div>
      <p style="font-size:.83rem;color:var(--text-2);flex:1;margin:0">
        ${c.preview_description || c.description || 'No description available.'}
      </p>
      <div style="display:flex;align-items:center;justify-content:space-between;
                  padding-top:.6rem;border-top:1px solid var(--border)">
        <div>${priceDisplay}</div>
        ${ctaBtn}
      </div>
    </div>`;
  }).join('');

  const promoBanner = promos.length > 0 ? `
  <div class="card card-gold" style="margin-bottom:1.8rem;padding:1.2rem 1.5rem">
    <div style="font-family:var(--font-mono);font-size:.72rem;
                letter-spacing:.1em;color:var(--gold);margin-bottom:.6rem">
      🎁 SPECIAL PROMOTIONS
    </div>
    <div style="display:flex;gap:.8rem;flex-wrap:wrap">
      ${promos.map(p => `
        <a href="/catalog/promotions" style="text-decoration:none;flex:1;min-width:200px">
          <div style="background:rgba(0,0,0,.25);border-radius:8px;padding:.8rem 1rem;
                      border:1px solid rgba(201,168,76,.3)">
            <div style="font-weight:600;font-size:.88rem;color:var(--gold)">${p.title}</div>
            <div style="font-size:.78rem;color:rgba(255,255,255,.6);margin-top:.2rem">
              ${p.course_count} courses · ${DURATION_LABELS[p.duration]}
            </div>
            <div style="font-size:1rem;font-weight:700;color:#fff;margin-top:.3rem">
              RM ${Number(p.price_myr).toFixed(2)}
            </div>
          </div>
        </a>`).join('')}
    </div>
  </div>` : '';

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">Course Catalog</h1>
      <p class="page-header-sub">${courses.length} course(s) available</p>
    </div>
  </div>
  ${promoBanner}
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));
              gap:1.2rem">
    ${courseCards || '<p style="color:var(--text-3)">No courses available yet.</p>'}
  </div>`;

  res.send(layout('Course Catalog', body, user));
};

// ─── COURSE PREVIEW PAGE ──────────────────────────────────────────────────────
// Shows course details, free materials, and pricing table
exports.coursePreview = async (req, res) => {
  const user     = req.session.user || null;
  const courseId = req.params.courseId;

  const [[course]] = await db.query(`
    SELECT c.*, u.full_name AS teacher_name
    FROM   courses c LEFT JOIN users u ON c.teacher_id = u.id
    WHERE  c.id = ? AND c.is_published = TRUE
  `, [courseId]);
  if (!course) return res.redirect('/catalog');

  const [pricing] = await db.query(`
    SELECT * FROM course_pricing
    WHERE course_id = ? AND is_active = TRUE
    ORDER BY FIELD(duration,'1_month','3_months','5_months','1_year')
  `, [courseId]);

  const [freeMaterials] = await db.query(
    `SELECT id, title, description, original_filename, file_size
     FROM materials WHERE course_id = ? AND is_free = TRUE
     ORDER BY created_at`,
    [courseId]
  );

  // Check if logged-in student is already subscribed
  let isSubscribed = false;
  if (user && user.role === 'student') {
    isSubscribed = await hasActiveSubscription(user.id, courseId);
  }

  const pricingRows = pricing.map(p => `
  <tr>
    <td style="font-weight:600">${DURATION_LABELS[p.duration]}</td>
    <td>
      <span style="font-size:1.1rem;font-weight:700;color:var(--gold)">
        RM ${Number(p.price_myr).toFixed(2)}
      </span>
    </td>
    <td>${subscribeBtn(user, courseId, p.duration, isSubscribed)}</td>
  </tr>`).join('');

  const freeMaterialsList = freeMaterials.length > 0 ? `
  <div class="section-title">🆓 Free Preview Materials</div>
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
    <table class="data-table">
      <tr><th>Title</th><th>Description</th><th>File</th><th>Download</th></tr>
      ${freeMaterials.map(m => `
        <tr>
          <td style="font-weight:500">${m.title}</td>
          <td style="color:var(--text-2);font-size:.82rem">${m.description||'—'}</td>
          <td style="font-family:var(--font-mono);font-size:.77rem;color:var(--text-3)">
            ${m.original_filename||'—'}
          </td>
          <td>
            <a href="/student/download/${m.stored_filename||''}"
               class="btn btn-success" style="padding:.22rem .55rem;font-size:.75rem">
              ⬇ Free Download
            </a>
          </td>
        </tr>`).join('')}
    </table>
  </div>` : '';

  const subscribeBlock = course.is_free ? `
  <div class="card" style="text-align:center;padding:1.5rem;border-color:var(--green)">
    <div style="font-size:1.1rem;font-weight:700;color:var(--green);margin-bottom:.5rem">
      This course is FREE
    </div>
    ${user && user.role === 'student'
      ? `<a href="/student/courses/${courseId}" class="btn btn-success" style="padding:.5rem 1.5rem">Access Course</a>`
      : `<a href="/login" class="btn btn-primary" style="padding:.5rem 1.5rem">Login to Access</a>`}
  </div>`
  : pricing.length > 0 ? `
  <div class="section-title">💳 Subscribe to Access Full Content</div>
  <div class="card" style="padding:0;overflow:hidden;margin-bottom:1.5rem">
    <table class="data-table">
      <tr><th>Duration</th><th>Price</th><th>Action</th></tr>
      ${pricingRows}
    </table>
  </div>`
  : `<div class="card" style="text-align:center;padding:1.5rem;color:var(--text-3)">
      Pricing not yet available for this course.
    </div>`;

  const body = `
  <div style="margin-bottom:.8rem">
    <a href="/catalog" style="color:var(--text-3);font-size:.83rem;text-decoration:none">← Back to Catalog</a>
  </div>
  <div style="display:grid;grid-template-columns:2fr 1fr;gap:1.5rem;align-items:start">
    <div>
      <div style="font-family:var(--font-mono);font-size:.75rem;color:var(--gold);margin-bottom:.4rem">
        ${course.course_code}
      </div>
      <h1 class="page-header-title" style="margin-bottom:.5rem">${course.course_name}</h1>
      <p style="color:var(--text-2);font-size:.88rem;margin-bottom:1rem">
        👨‍🏫 ${course.teacher_name || '—'}
        ${isSubscribed ? '<span class="badge badge-success" style="margin-left:.6rem">✅ SUBSCRIBED</span>' : ''}
      </p>
      <p style="font-size:.9rem;line-height:1.7;color:var(--text)">
        ${course.preview_description || course.description || 'No description available.'}
      </p>
    </div>
    <div>
      <div class="card" style="padding:1.2rem;border-top:3px solid var(--klein)">
        <div style="font-size:.75rem;text-transform:uppercase;letter-spacing:.1em;
                    color:var(--text-3);margin-bottom:.6rem;font-family:var(--font-mono)">
          This course includes
        </div>
        <ul style="list-style:none;padding:0;font-size:.84rem;color:var(--text-2)">
          <li style="margin-bottom:.3rem">📚 Full course materials</li>
          <li style="margin-bottom:.3rem">📝 Assignments & grading</li>
          <li style="margin-bottom:.3rem">🎥 Live session access</li>
          <li>📊 Progress tracking</li>
        </ul>
      </div>
    </div>
  </div>
  <div style="margin-top:2rem">
    ${subscribeBlock}
    ${freeMaterialsList}
  </div>`;

  res.send(layout(course.course_name, body, user));
};

// ─── PROMOTIONS PAGE ──────────────────────────────────────────────────────────
exports.promotions = async (req, res) => {
  const user = req.session.user || null;

  const [promos] = await db.query(`
    SELECT p.*
    FROM   promotions p
    WHERE  p.is_active = TRUE
    AND    (p.valid_until IS NULL OR p.valid_until >= CURDATE())
    ORDER  BY p.price_myr
  `);

  // Fetch courses for each promotion
  const promoCards = await Promise.all(promos.map(async (p) => {
    const [courses] = await db.query(`
      SELECT c.course_code, c.course_name
      FROM   promotion_courses pc
      JOIN   courses c ON pc.course_id = c.id
      WHERE  pc.promotion_id = ?
    `, [p.id]);
    const courseList = courses.map(c =>
      `<li style="margin-bottom:.2rem">
         <span class="badge badge-klein" style="margin-right:.4rem">${c.course_code}</span>
         ${c.course_name}
       </li>`
    ).join('');

    const savings = courses.length > 0 ? '' : '';
    const ctaBtn = promotionBtn(user, p.id,
  'style="width:100%;justify-content:center;padding:.55rem;font-size:.88rem"');

    return `
    <div class="card" style="border-top:3px solid var(--gold);
                              display:flex;flex-direction:column;gap:1rem">
      <div>
        <div style="font-family:var(--font-mono);font-size:.68rem;
                    letter-spacing:.1em;color:var(--gold);margin-bottom:.3rem">
          BUNDLE · ${DURATION_LABELS[p.duration]}
        </div>
        <h3 style="font-family:var(--font-display);font-size:.95rem;
                   color:var(--text);margin:0;border:none;padding:0">
          ${p.title}
        </h3>
        <p style="font-size:.82rem;color:var(--text-2);margin:.5rem 0 0">
          ${p.description || ''}
        </p>
      </div>
      <div>
        <div style="font-size:.75rem;text-transform:uppercase;letter-spacing:.08em;
                    color:var(--text-3);margin-bottom:.4rem;font-family:var(--font-mono)">
          Includes ${courses.length} course(s):
        </div>
        <ul style="list-style:none;padding:0;font-size:.84rem">${courseList}</ul>
      </div>
      <div style="padding-top:.8rem;border-top:1px solid var(--border);
                  display:flex;align-items:center;justify-content:space-between">
        <span style="font-size:1.3rem;font-weight:700;color:var(--gold)">
          RM ${Number(p.price_myr).toFixed(2)}
        </span>
        ${ctaBtn}
      </div>
    </div>`;
  }));

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">🎁 Promotions</h1>
      <p class="page-header-sub">Bundle multiple courses at a special price</p>
    </div>
    <a href="/catalog" class="btn btn-ghost">← All Courses</a>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:1.2rem">
    ${promoCards.length ? promoCards.join('') : '<p style="color:var(--text-3)">No promotions available.</p>'}
  </div>`;

  res.send(layout('Promotions', body, user));
};