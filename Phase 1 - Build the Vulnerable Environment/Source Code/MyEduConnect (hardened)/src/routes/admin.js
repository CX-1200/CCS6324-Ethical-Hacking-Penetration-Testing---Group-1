const express   = require('express');
const router    = express.Router();

// FIX #V-08 - Broken Access Control – Admin Portal Role Check
const requireLogin = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const adminCtrl = require('../controllers/adminController');

router.use(requireLogin, requireRole(['admin']));

const { uploadCsv } = require('../config/upload');

// Dashboard
router.get ('/dashboard',          requireLogin, adminCtrl.dashboard);

// User management
router.get ('/users',              requireLogin, adminCtrl.listUsers);
router.get ('/users/new',          requireLogin, adminCtrl.newUserForm);
router.post('/users/create',       requireLogin, adminCtrl.createUser);
router.get ('/users/:id/edit',     requireLogin, adminCtrl.editUserForm);
router.post('/users/:id/update',   requireLogin, adminCtrl.updateUser);
router.post('/users/:id/delete',   requireLogin, adminCtrl.deleteUser);

// Grade management
router.get ('/grades',             requireLogin, adminCtrl.listGrades);
router.get ('/grades/:id/edit',   requireLogin, adminCtrl.editGradeForm);
router.post('/grades/:id/update', requireLogin, adminCtrl.updateGrade);

// Student search (contains V-01 SQLi)
router.get ('/search',             requireLogin, adminCtrl.search);

// Announcements
router.get ('/announcements',           requireLogin, adminCtrl.listAnnouncements);
router.post('/announcements/create',    requireLogin, adminCtrl.createAnnouncement);
router.post('/announcements/:id/delete', requireLogin, adminCtrl.deleteAnnouncement);

// ── Course Management ──
router.get ('/courses',                    requireLogin, adminCtrl.listCourses);
router.post('/courses/create',            requireLogin, adminCtrl.createCourse);
router.get ('/courses/:id/edit',          requireLogin, adminCtrl.editCourseForm);
router.post('/courses/:id/update',        requireLogin, adminCtrl.updateCourse);
router.post('/courses/:id/delete',        requireLogin, adminCtrl.deleteCourse);
router.get ('/courses/:id/enrollments',   requireLogin, adminCtrl.manageEnrollments);
router.post('/courses/:id/enroll',        requireLogin, adminCtrl.addEnrollment);
router.post('/courses/:id/unenroll/:uid', requireLogin, adminCtrl.removeEnrollment);

// Payment management
router.get ('/payments',               requireLogin, adminCtrl.listPayments);
router.get ('/payments/:id/review',    requireLogin, adminCtrl.reviewPayment);
router.post('/payments/:id/approve',   requireLogin, adminCtrl.approvePayment);
router.post('/payments/:id/reject',    requireLogin, adminCtrl.rejectPayment);
router.get ('/payments/:id/receipt',   requireLogin, adminCtrl.viewReceipt);

// ── Parent-Student Links ──
router.get ('/parents',             requireLogin, adminCtrl.listParentLinks);
router.post('/parents/link',        requireLogin, adminCtrl.addParentLink);
router.post('/parents/unlink/:id',  requireLogin, adminCtrl.removeParentLink);

// Pricing
router.get ('/pricing',                requireLogin, adminCtrl.listPricing);
router.post('/pricing/upsert',         requireLogin, adminCtrl.upsertPrice);

// Promotions
router.get ('/promotions',             requireLogin, adminCtrl.listPromotions);
router.post('/promotions/create',      requireLogin, adminCtrl.createPromotion);
router.get ('/promotions/:id/edit',    requireLogin, adminCtrl.editPromoForm);
router.post('/promotions/:id/update',  requireLogin, adminCtrl.updatePromotion);
router.post('/promotions/:id/delete',  requireLogin, adminCtrl.deletePromotion);

// ── CSV Bulk Import ──
router.get ('/import',              requireLogin, adminCtrl.importPage);
router.post('/import/users',       requireLogin, uploadCsv.single('file'), adminCtrl.importUsers);
router.post('/import/enrollments', requireLogin, uploadCsv.single('file'), adminCtrl.importEnrollments);

module.exports = router;