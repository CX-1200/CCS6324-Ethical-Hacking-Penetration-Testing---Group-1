// src/routes/api.js
// REST API v1 — all endpoints under /api/v1/

const express    = require('express');
const router     = express.Router();
const apiCtrl    = require('../controllers/apiController');
const { apiAuth, requireApiRole } = require('../middleware/apiAuthMiddleware');

router.post('/auth/login', apiCtrl.login);

// 以下全部需要有效 token
router.use(apiAuth);

// FIX V-API-5: 用户列表仅 admin
router.get('/users', requireApiRole(['admin']), apiCtrl.listUsers);

router.get('/users/:id',              apiCtrl.getUser);
router.put('/users/:id',              apiCtrl.updateUser);
router.get('/grades/:studentId',       apiCtrl.studentGrades);
router.get('/payments/:txnRef',        apiCtrl.getPayment);
router.get('/courses/:id/materials',   apiCtrl.getCourseMaterials);
router.post('/subscriptions',          apiCtrl.createSubscription);

module.exports = router;