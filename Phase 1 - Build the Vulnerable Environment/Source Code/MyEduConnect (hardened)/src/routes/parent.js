const express    = require('express');
const router     = express.Router();

// FIX #V-08 - Broken Access Control – Admin Portal Role Check - Parent Portal
const requireLogin = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const parentCtrl = require('../controllers/parentController');

router.use(requireLogin, requireRole(['parent', 'admin']));
const { uploadReceipt } = require('../config/upload');

// Parent 和 admin 才能访问
const parentAccess = [requireLogin, requireRole(['parent', 'admin'])];

router.get('/dashboard',          ...parentAccess, parentCtrl.dashboard);

// VULN V-03: studentId 取自 URL，不验证是否属于这个家长
router.get('/child/:studentId',   ...parentAccess, parentCtrl.childDetail);

router.get('/child/:studentId/payments', ...parentAccess, parentCtrl.childPayments);

// Parent subscribe for child
router.get('/child/:studentId/subscribe',       requireLogin, parentCtrl.subscribePage);
router.get('/payments/checkout',                requireLogin, parentCtrl.parentCheckout);
router.post('/payments/checkout/card',          requireLogin, parentCtrl.parentProcessCard);
router.post('/payments/checkout/bank',          requireLogin,
uploadReceipt.single('receipt'),       parentCtrl.parentProcessBank);

router.get('/payments', requireLogin, parentCtrl.myPayments);
router.get('/child-select', requireLogin, parentCtrl.childSelect);

module.exports = router;