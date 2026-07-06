// src/routes/api.js
// REST API v1 — all endpoints under /api/v1/

const express    = require('express');
const router     = express.Router();
const apiCtrl    = require('../controllers/apiController');
const { requireApiAuth } = require('../middleware/apiAuthMiddleware');

// ── Authentication ────────────────────────────────────────────────────────────
// VULN V-API-6: no rate limiting
router.post('/auth/login',  apiCtrl.login);
router.get ('/auth/me',     requireApiAuth, apiCtrl.me);

// ── Users ────────────────────────────────────────────────────────────────────
// VULN V-API-5: GET /users accessible by any role, not just admin
// VULN V-API-4: response includes password hash
router.get ('/users',       requireApiAuth, apiCtrl.listUsers);
router.get ('/users/:id',   requireApiAuth, apiCtrl.getUser);      // VULN V-API-2 BOLA
router.put ('/users/:id',   requireApiAuth, apiCtrl.updateUser);   // VULN V-API-3 Mass Assignment

// ── Courses ───────────────────────────────────────────────────────────────────
router.get('/courses',          requireApiAuth, apiCtrl.listCourses);
router.get('/courses/:id',      requireApiAuth, apiCtrl.getCourse);
router.get('/courses/:id/materials', requireApiAuth, apiCtrl.getCourseMaterials); // VULN V-API-2: no sub check

// ── Grades ────────────────────────────────────────────────────────────────────
router.get('/grades',            requireApiAuth, apiCtrl.myGrades);
router.get('/grades/:studentId', requireApiAuth, apiCtrl.studentGrades); // VULN V-API-2 BOLA

// ── Subscriptions ─────────────────────────────────────────────────────────────
router.get ('/subscriptions',    requireApiAuth, apiCtrl.mySubscriptions);
router.post('/subscriptions',    requireApiAuth, apiCtrl.createSubscription); // VULN V-API-3 Mass Assignment

// ── Payments ──────────────────────────────────────────────────────────────────
router.get('/payments',          requireApiAuth, apiCtrl.myPayments);
router.get('/payments/:txnRef',  requireApiAuth, apiCtrl.getPayment); // VULN V-API-2 BOLA

module.exports = router;