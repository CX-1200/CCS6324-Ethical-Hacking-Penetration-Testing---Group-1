const express     = require('express');
const router      = express.Router();

// FIX #V-08 - Broken Access Control – Admin Portal Role Check - Student Portal
const requireLogin = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const studentCtrl = require('../controllers/studentController');

router.use(requireLogin, requireRole(['student', 'admin']));

const { uploadSubmission } = require('../config/upload');
const paymentCtrl    = require('../controllers/paymentController');
const { uploadReceipt } = require('../config/upload');
const { attachSubscription } = require('../middleware/subscriptionMiddleware');

// 更新 coursePage route，加入 attachSubscription middleware：
router.get('/courses/:courseId',
  requireLogin,
  attachSubscription('courseId'),   // ← 加在这里
  studentCtrl.coursePage
);

// Existing routes
router.get ('/dashboard',  requireLogin, studentCtrl.dashboard);
router.get ('/grades',     requireLogin, studentCtrl.grades);
router.get ('/profile',    requireLogin, studentCtrl.showProfile);
router.post('/profile',    requireLogin, studentCtrl.updateProfile);

// New routes
router.get('/courses/:courseId', requireLogin, studentCtrl.coursePage);

router.post(
  '/assignments/:id/submit',
  requireLogin,
  uploadSubmission.single('file'),
  studentCtrl.submitAssignment
);

router.get('/submissions',          requireLogin, studentCtrl.mySubmissions);
router.get('/download/:filename',   requireLogin, studentCtrl.download);

// Payment routes
router.get ('/payments/checkout',         requireLogin, paymentCtrl.checkoutPage);
router.post('/payments/checkout/card',    requireLogin, paymentCtrl.processCard);
router.post('/payments/checkout/bank',    requireLogin,
            uploadReceipt.single('receipt'), paymentCtrl.processBankTransfer);
router.get ('/payments',                  requireLogin, paymentCtrl.myPayments);
router.get ('/payments/:txnRef',          requireLogin, paymentCtrl.transactionDetail);
router.get ('/subscriptions',             requireLogin, paymentCtrl.mySubscriptions);

module.exports = router;