// src/controllers/paymentController.js
// Student-facing payment flow — self-contained layout, no cross-controller dependency

const db   = require('../config/db');
const { DURATION_LABELS, DURATION_DAYS, hasActiveSubscription }
  = require('./catalogController');

// ─── Shared student layout ────────────────────────────────────────────────────
// Mirrors studentController layout so payment pages look consistent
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
      <a href="/student/dashboard"  class="nav-item"><span class="nav-icon">▦</span> Dashboard</a>
      <a href="/student/grades?student_id=${user.id}" class="nav-item"><span class="nav-icon">📊</span> My Grades</a>
      <a href="/student/submissions" class="nav-item"><span class="nav-icon">📤</span> My Submissions</a>
      <a href="/student/profile"    class="nav-item"><span class="nav-icon">👤</span> Profile</a>
      <div class="nav-section-label" style="margin-top:.5rem">Payments</div>
      <a href="/student/payments"       class="nav-item"><span class="nav-icon">💳</span> My Payments</a>
      <a href="/student/subscriptions"  class="nav-item"><span class="nav-icon">🔓</span> Subscriptions</a>
      <a href="/catalog"                class="nav-item"><span class="nav-icon">🛒</span> Course Catalog</a>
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

// ─── Generate transaction ref (INTENTIONAL VULN V-09: sequential, enumerable) ─
const generateTxnRef = async () => {
  const today = new Date().toISOString().slice(0,10).replace(/-/g,'');
  const [[{ cnt }]] = await db.query(
    `SELECT COUNT(*) AS cnt FROM payment_transactions WHERE DATE(created_at) = CURDATE()`
  );
  return `TXN-${today}-${String(cnt + 1).padStart(6,'0')}`;
};

// ─── Resolve what the student is buying ──────────────────────────────────────
const resolveItem = async (courseId, promotionId, duration) => {
  if (promotionId) {
    const [[promo]] = await db.query(`
      SELECT p.*, GROUP_CONCAT(pc.course_id) AS course_ids
      FROM   promotions p
      JOIN   promotion_courses pc ON pc.promotion_id = p.id
      WHERE  p.id = ? AND p.is_active = TRUE
      GROUP  BY p.id
    `, [promotionId]);
    if (!promo) return null;
    const courseIds = promo.course_ids ? promo.course_ids.split(',').map(Number) : [];
    return { type:'promotion', id:promo.id, name:promo.title,
             duration:promo.duration, amount:promo.price_myr, courseIds };
  }
  if (courseId && duration) {
    const [[pricing]] = await db.query(`
      SELECT cp.price_myr, c.course_name, c.id AS cid
      FROM   course_pricing cp
      JOIN   courses c ON cp.course_id = c.id
      WHERE  cp.course_id = ? AND cp.duration = ? AND cp.is_active = TRUE
    `, [courseId, duration]);
    if (!pricing) return null;
    return { type:'course', id:Number(courseId), name:pricing.course_name,
             duration, amount:pricing.price_myr, courseIds:[Number(courseId)] };
  }
  return null;
};

// ─── Create subscription records after successful payment ─────────────────────
const createSubscriptions = async (studentId, courseIds, duration) => {
  const days    = DURATION_DAYS[duration] || 30;
  const now     = new Date();
  const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  for (const courseId of courseIds) {
    await db.query(`
      INSERT INTO subscriptions
        (student_id, course_id, duration, starts_at, expires_at, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `, [studentId, courseId, duration, now, expires]);
  }
};

// ─── CHECKOUT PAGE ────────────────────────────────────────────────────────────
exports.checkoutPage = async (req, res) => {
  const user        = req.session.user;
  const courseId    = req.query.course_id    || null;
  const promotionId = req.query.promotion_id || null;
  const duration    = req.query.duration     || null;

  const item = await resolveItem(courseId, promotionId, duration);
  if (!item) return res.redirect('/catalog');

  if (item.type === 'course') {
    const already = await hasActiveSubscription(user.id, item.id);
    if (already) return res.redirect(`/catalog/course/${item.id}`);
  }

  const alertMsg = req.query.err
    ? `<div class="alert alert-danger">❌ ${decodeURIComponent(req.query.err)}</div>`
    : '';

  // Build query string for form redirects
  const backQs = item.type === 'course'
    ? `course_id=${item.id}&duration=${item.duration}`
    : `promotion_id=${item.id}`;

  const body = `
  <div style="max-width:580px;margin:0 auto">
    <a href="/catalog" class="btn btn-ghost"
       style="padding:.3rem .8rem;font-size:.82rem;margin-bottom:1.2rem;
              display:inline-block">← Back to Catalog</a>
    ${alertMsg}

    <!-- Order Summary -->
    <div class="card" style="margin-bottom:1.2rem;
                              border-top:3px solid var(--gold)">
      <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;
                  color:var(--text-3);font-family:var(--font-mono);margin-bottom:.5rem">
        Order Summary
      </div>
      <div style="font-weight:600;font-size:.95rem;margin-bottom:.2rem">
        ${item.name}
      </div>
      <div style="font-size:.82rem;color:var(--text-2);margin-bottom:.5rem">
        Duration: ${DURATION_LABELS[item.duration]}
        ${item.type === 'promotion' ? ` &nbsp;·&nbsp; ${item.courseIds.length} course(s)` : ''}
      </div>
      <div style="font-size:1.4rem;font-weight:700;color:var(--gold)">
        RM ${Number(item.amount).toFixed(2)}
      </div>
    </div>

    <!-- Method Tabs -->
    <div style="display:flex;gap:.6rem;margin-bottom:1.2rem">
      <button id="tab-card" onclick="switchTab('card')"
              style="flex:1;padding:.55rem;border-radius:var(--radius-sm);
                     font-size:.85rem;font-weight:500;cursor:pointer;
                     border:2px solid var(--klein);background:rgba(0,47,167,.15);
                     color:var(--text);font-family:var(--font-body)">
        💳 Card Payment
      </button>
      <button id="tab-bank" onclick="switchTab('bank')"
              style="flex:1;padding:.55rem;border-radius:var(--radius-sm);
                     font-size:.85rem;font-weight:500;cursor:pointer;
                     border:2px solid var(--border);background:var(--surface2);
                     color:var(--text-2);font-family:var(--font-body)">
        🏦 Bank Transfer
      </button>
    </div>

    <!-- Card Panel -->
    <div id="panel-card">
      <div class="card" style="padding:1.4rem">
        <form method="POST" action="/student/payments/checkout/card">
          <input type="hidden" name="course_id"    value="${item.type==='course'    ? item.id : ''}">
          <input type="hidden" name="promotion_id" value="${item.type==='promotion' ? item.id : ''}">
          <input type="hidden" name="duration"     value="${item.duration}">
          <!-- VULN V-10: amount from client, server does not re-verify price from DB -->
          <input type="hidden" name="amount"       value="${item.amount}">
          <div class="form-group">
            <label class="form-label">Card Number</label>
            <input class="form-input" name="card_number" maxlength="19"
                   placeholder="1234 5678 9012 3456"
                   style="font-family:var(--font-mono);letter-spacing:.1em"
                   oninput="this.value=this.value.replace(/[^0-9]/g,'').replace(/(.{4})/g,'$1 ').trim()"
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
              <input class="form-input" name="expiry" maxlength="5"
                     placeholder="MM/YY" style="font-family:var(--font-mono)"
                     oninput="if(this.value.length===2&&!this.value.includes('/'))this.value+='/'"
                     required>
            </div>
            <div class="form-group">
              <label class="form-label">CVV</label>
              <input class="form-input" name="cvv" maxlength="3"
                     placeholder="123" type="password"
                     style="font-family:var(--font-mono)" required>
            </div>
          </div>
          <div style="background:rgba(34,197,94,.06);border:1px solid rgba(34,197,94,.2);
                      border-radius:var(--radius-sm);padding:.65rem .9rem;
                      font-size:.78rem;color:var(--text-2);margin:.8rem 0">
            🔒 Mock payment environment — no real card data is processed or stored.
          </div>
          <button class="btn btn-primary" type="submit"
                  style="width:100%;padding:.65rem;font-size:.9rem;font-weight:600">
            Pay RM ${Number(item.amount).toFixed(2)}
          </button>
        </form>
      </div>
    </div>

    <!-- Bank Transfer Panel -->
    <div id="panel-bank" style="display:none">
      <div class="card" style="padding:1.4rem">
        <div style="background:rgba(0,47,167,.08);border:1px solid rgba(0,47,167,.3);
                    border-radius:var(--radius-sm);padding:1rem 1.1rem;
                    margin-bottom:1.1rem;font-size:.85rem">
          <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;
                      color:var(--text-3);font-family:var(--font-mono);margin-bottom:.6rem">
            Transfer to this account
          </div>
          <div style="display:flex;flex-direction:column;gap:.35rem">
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
              <span style="font-weight:700;color:var(--gold);font-size:1rem">
                RM ${Number(item.amount).toFixed(2)}
              </span></div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--text-3)">Reference</span>
              <span style="font-size:.82rem;color:var(--text-2)">Your username / email</span></div>
          </div>
        </div>
        <p style="font-size:.82rem;color:var(--text-2);margin-bottom:.9rem">
          After transferring, upload your receipt below.
          Access will be activated once our team verifies payment
          (typically within 1–2 business hours).
        </p>
        <form method="POST" action="/student/payments/checkout/bank"
              enctype="multipart/form-data">
          <input type="hidden" name="course_id"    value="${item.type==='course'    ? item.id : ''}">
          <input type="hidden" name="promotion_id" value="${item.type==='promotion' ? item.id : ''}">
          <input type="hidden" name="duration"     value="${item.duration}">
          <input type="hidden" name="amount"       value="${item.amount}">
          <div class="form-group">
            <label class="form-label">Your Bank Name</label>
            <input class="form-input" name="bank_name"
                   placeholder="e.g. Maybank, CIMB, Public Bank" required>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Receipt (JPG, PNG or PDF — max 5MB)</label>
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
  </div>

  <script>
    function switchTab(m) {
      const isCard = m === 'card';
      document.getElementById('panel-card').style.display = isCard ? 'block' : 'none';
      document.getElementById('panel-bank').style.display = isCard ? 'none'  : 'block';
      const activeStyle  = 'border:2px solid var(--klein);background:rgba(0,47,167,.15);color:var(--text)';
      const normalStyle  = 'border:2px solid var(--border);background:var(--surface2);color:var(--text-2)';
      document.getElementById('tab-card').style.cssText += isCard ? activeStyle : normalStyle;
      document.getElementById('tab-bank').style.cssText += isCard ? normalStyle : activeStyle;
    }
  </script>`;

  res.send(layout('Checkout', body, user));
};

// ─── PROCESS CARD ────────────────────────────────────────────────────────────
exports.processCard = async (req, res) => {
  const user = req.session.user;
  const { course_id, promotion_id, duration, amount, card_number, card_holder } = req.body;
  const item = await resolveItem(course_id || null, promotion_id || null, duration);
  if (!item) return res.redirect('/catalog');

  // VULN V-10: uses client-supplied amount instead of re-fetching from DB
  const finalAmount = parseFloat(amount);
  const txnRef = await generateTxnRef();
  const last4  = (card_number || '').replace(/\s/g,'').slice(-4) || '0000';

  try {
    await db.query(`
      INSERT INTO payment_transactions
        (transaction_ref, student_id, course_id, promotion_id, duration,
         amount_myr, payment_method, status, card_last4, card_holder, paid_at)
      VALUES (?,?,?,?,?,?,'card','paid',?,?,NOW())
    `, [
      txnRef, user.id,
      item.type === 'course'     ? item.id : null,
      item.type === 'promotion'  ? item.id : null,
      item.duration, finalAmount, last4, card_holder || null
    ]);
    await createSubscriptions(user.id, item.courseIds, item.duration);
    res.redirect(`/student/payments/${txnRef}?success=1`);
  } catch(err) {
    const qs = item.type === 'course'
      ? `course_id=${item.id}&duration=${item.duration}`
      : `promotion_id=${item.id}`;
    res.redirect(`/student/payments/checkout?${qs}&err=${encodeURIComponent(err.message)}`);
  }
};

// ─── PROCESS BANK TRANSFER ────────────────────────────────────────────────────
exports.processBankTransfer = async (req, res) => {
  const user = req.session.user;
  const { course_id, promotion_id, duration, amount, bank_name } = req.body;
  const item = await resolveItem(course_id || null, promotion_id || null, duration);
  if (!item) return res.redirect('/catalog');

  const qs = item.type === 'course'
    ? `course_id=${item.id}&duration=${item.duration}`
    : `promotion_id=${item.id}`;

  if (!req.file) return res.redirect(
    `/student/payments/checkout?${qs}&err=Receipt+file+required`
  );

  const txnRef      = await generateTxnRef();
  const finalAmount = parseFloat(amount); // VULN V-10

  await db.query(`
    INSERT INTO payment_transactions
      (transaction_ref, student_id, course_id, promotion_id, duration,
       amount_myr, payment_method, status,
       bank_name, receipt_filename, receipt_original)
    VALUES (?,?,?,?,?,?,'bank_transfer','receipt_uploaded',?,?,?)
  `, [
    txnRef, user.id,
    item.type === 'course'    ? item.id : null,
    item.type === 'promotion' ? item.id : null,
    item.duration, finalAmount,
    bank_name || null, req.file.filename, req.file.originalname
  ]);

  res.redirect(`/student/payments/${txnRef}?pending=1`);
};

// ─── MY PAYMENTS ─────────────────────────────────────────────────────────────
exports.myPayments = async (req, res) => {
  const user = req.session.user;
  const [txns] = await db.query(`
    SELECT t.*, c.course_name, c.course_code, p.title AS promo_title
    FROM   payment_transactions t
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.student_id = ?
    ORDER  BY t.created_at DESC
  `, [user.id]);

  const SC = { paid:'var(--green)', receipt_uploaded:'var(--warn)',
               pending:'var(--text-3)', rejected:'var(--danger)' };
  const SL = { paid:'Paid', receipt_uploaded:'Pending Review',
               pending:'Pending', rejected:'Rejected' };

  const rows = txns.map(t => `
  <tr>
    <td style="font-family:var(--font-mono);font-size:.75rem">
      <a href="/student/payments/${t.transaction_ref}"
         style="color:var(--accent)">${t.transaction_ref}</a>
    </td>
    <td style="font-weight:500">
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

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">My Payments</h1>
      <p class="page-header-sub">${txns.length} transaction(s)</p>
    </div>
    <a href="/catalog" class="btn btn-gold"
       style="padding:.35rem .9rem;font-size:.82rem">🛒 Browse Courses</a>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Ref</th><th>Item</th><th>Duration</th>
          <th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr>
      ${rows.length ? rows
        : '<tr><td colspan="7" style="color:var(--text-3)">No transactions yet.</td></tr>'}
    </table>
  </div>`;
  res.send(layout('My Payments', body, user));
};

// ─── TRANSACTION DETAIL (VULN V-03 IDOR) ─────────────────────────────────────
exports.transactionDetail = async (req, res) => {
  const user = req.session.user;
  // VULN V-03: no AND student_id = user.id — any logged-in user can view any txn
  const [[txn]] = await db.query(`
    SELECT t.*, c.course_name, c.course_code, p.title AS promo_title
    FROM   payment_transactions t
    LEFT JOIN courses    c ON t.course_id    = c.id
    LEFT JOIN promotions p ON t.promotion_id = p.id
    WHERE  t.transaction_ref = ?
  `, [req.params.txnRef]);
  if (!txn) return res.redirect('/student/payments');

  const SC = { paid:'var(--green)', receipt_uploaded:'var(--warn)',
               pending:'var(--text-3)', rejected:'var(--danger)' };
  const SL = { paid:'PAID', receipt_uploaded:'PENDING REVIEW',
               pending:'PENDING', rejected:'REJECTED' };

  const banner = req.query.success === '1' ? `
    <div style="background:rgba(34,197,94,.1);border:1px solid var(--green);
                border-radius:var(--radius);padding:1.2rem;text-align:center;
                margin-bottom:1.2rem">
      <div style="font-size:1.4rem;margin-bottom:.3rem">🎉</div>
      <div style="font-weight:700;color:var(--green);margin-bottom:.25rem">
        Payment Successful!
      </div>
      <p style="font-size:.85rem;color:var(--text-2);margin:0">
        Course access activated.
        <a href="/student/dashboard" style="color:var(--accent)">Go to Dashboard →</a>
      </p>
    </div>`
  : req.query.pending === '1' ? `
    <div style="background:rgba(245,158,11,.08);border:1px solid var(--warn);
                border-radius:var(--radius);padding:1.2rem;text-align:center;
                margin-bottom:1.2rem">
      <div style="font-weight:700;color:var(--warn);margin-bottom:.25rem">
        ⏳ Receipt Submitted — Awaiting Approval
      </div>
      <p style="font-size:.85rem;color:var(--text-2);margin:0">
        We'll activate access once payment is verified (1–2 business hours).
      </p>
    </div>` : '';

  const row = (label, value) => `
    <div style="display:flex;justify-content:space-between;
                padding:.45rem 0;border-bottom:1px solid var(--border)">
      <span style="color:var(--text-3);font-size:.84rem">${label}</span>
      <span style="color:var(--text);font-size:.84rem;font-weight:500">${value}</span>
    </div>`;

  const body = `
  <div style="max-width:500px;margin:0 auto">
    <div class="page-header">
      <div>
        <h1 class="page-header-title">Receipt</h1>
        <p class="page-header-sub">${txn.transaction_ref}</p>
      </div>
      <span style="color:${SC[txn.status]||'var(--text-3)'};font-weight:700;
                   font-family:var(--font-mono);font-size:.82rem">
        ${SL[txn.status] || txn.status}
      </span>
    </div>
    ${banner}
    <div class="card" style="padding:1.3rem">
      ${row('Item',
        txn.course_name
          ? `<span class="badge badge-klein" style="margin-right:.3rem">${txn.course_code}</span>${txn.course_name}`
          : (txn.promo_title || '—'))}
      ${row('Duration', DURATION_LABELS[txn.duration] || txn.duration)}
      ${row('Method', txn.payment_method === 'card' ? '💳 Credit/Debit Card' : '🏦 Bank Transfer')}
      ${txn.card_last4 ? row('Card', `<span style="font-family:var(--font-mono)">•••• •••• •••• ${txn.card_last4}</span>`) : ''}
      ${txn.bank_name  ? row('Bank', txn.bank_name) : ''}
      ${txn.receipt_original ? row('Receipt', `<span style="font-size:.8rem;color:var(--text-2)">${txn.receipt_original}</span>`) : ''}
      ${txn.rejection_reason ? `
        <div style="background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.25);
                    border-radius:var(--radius-sm);padding:.65rem .9rem;margin:.5rem 0">
          <div style="font-size:.72rem;color:var(--danger);text-transform:uppercase;
                      letter-spacing:.08em;margin-bottom:.2rem">Rejection Reason</div>
          <div style="font-size:.85rem;color:var(--text-2)">${txn.rejection_reason}</div>
        </div>` : ''}
      <div style="display:flex;justify-content:space-between;padding:.6rem 0;
                  margin-top:.3rem;border-top:2px solid var(--border)">
        <span style="color:var(--text-3)">Total Paid</span>
        <span style="font-size:1.1rem;font-weight:700;color:var(--gold)">
          RM ${Number(txn.amount_myr).toFixed(2)}
        </span>
      </div>
      <div style="font-size:.75rem;color:var(--text-3);text-align:right;
                  font-family:var(--font-mono)">
        ${new Date(txn.created_at).toLocaleString('en-MY')}
      </div>
    </div>
    <div style="text-align:center;margin-top:1rem">
      <a href="/student/payments" class="btn btn-ghost"
         style="padding:.4rem 1rem;font-size:.83rem">← My Payments</a>
    </div>
  </div>`;
  res.send(layout(`Receipt — ${txn.transaction_ref}`, body, user));
};

// ─── MY SUBSCRIPTIONS ─────────────────────────────────────────────────────────
exports.mySubscriptions = async (req, res) => {
  const user = req.session.user;
  const [subs] = await db.query(`
    SELECT s.*, c.course_name, c.course_code
    FROM   subscriptions s
    JOIN   courses c ON s.course_id = c.id
    WHERE  s.student_id = ?
    ORDER  BY s.expires_at DESC
  `, [user.id]);

  const rows = subs.map(s => {
    const isActive = s.status === 'active' && new Date(s.expires_at) > new Date();
    const daysLeft = Math.max(0,
      Math.ceil((new Date(s.expires_at) - new Date()) / (1000*60*60*24))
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
        ${isActive ? `<br><span style="font-size:.72rem;color:var(--text-3)">${daysLeft}d left</span>` : ''}
      </td>
      <td>
        ${isActive
          ? `<a href="/student/courses/${s.course_id}" class="btn btn-primary"
                style="padding:.22rem .55rem;font-size:.75rem">Access</a>`
          : `<a href="/catalog/course/${s.course_id}" class="btn btn-ghost"
                style="padding:.22rem .55rem;font-size:.75rem">Renew</a>`}
      </td>
    </tr>`;
  }).join('');

  const body = `
  <div class="page-header">
    <div>
      <h1 class="page-header-title">My Subscriptions</h1>
      <p class="page-header-sub">${subs.length} subscription(s)</p>
    </div>
    <a href="/catalog" class="btn btn-gold"
       style="padding:.35rem .9rem;font-size:.82rem">🛒 Browse More</a>
  </div>
  <div class="card" style="padding:0;overflow:hidden">
    <table class="data-table">
      <tr><th>Code</th><th>Course</th><th>Duration</th>
          <th>Expires</th><th>Status</th><th>Action</th></tr>
      ${rows.length ? rows
        : `<tr><td colspan="6" style="color:var(--text-3)">
             No subscriptions yet.
             <a href="/catalog" style="color:var(--accent);margin-left:.4rem">Browse courses →</a>
           </td></tr>`}
    </table>
  </div>`;
  res.send(layout('My Subscriptions', body, user));
};