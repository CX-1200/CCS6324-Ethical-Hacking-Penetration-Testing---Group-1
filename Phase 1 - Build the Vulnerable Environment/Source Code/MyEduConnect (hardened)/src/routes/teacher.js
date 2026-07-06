const express     = require('express');
const router      = express.Router();

// FIX #V-08 - Broken Access Control – Admin Portal Role Check - Teacher portal
const requireLogin = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const teacherCtrl = require('../controllers/teacherController');

router.use(requireLogin, requireRole(['teacher', 'admin']));

const { uploadMaterial, uploadSubmission } = require('../config/upload');

// Teacher portal — 需要登录 + role 是 teacher 或 admin
const teacherAccess = [requireLogin, requireRole(['teacher', 'admin'])];

// Dashboard
router.get('/dashboard', ...teacherAccess, teacherCtrl.dashboard);

// Course detail page（students + materials + assignments in one view）
router.get('/courses/:courseId', ...teacherAccess, teacherCtrl.courseDetail);

// Materials
router.post(
  '/courses/:courseId/materials',
  ...teacherAccess,
  uploadMaterial.single('file'),
  teacherCtrl.uploadMaterial
);
router.post('/materials/:id/delete', ...teacherAccess, teacherCtrl.deleteMaterial);

// Assignments
router.post('/courses/:courseId/assignments', ...teacherAccess, teacherCtrl.createAssignment);

// Submissions — view + grade
router.get('/assignments/:id/submissions', ...teacherAccess, teacherCtrl.viewSubmissions);
router.post('/submissions/:id/grade',          ...teacherAccess, teacherCtrl.gradeSubmission);

// File download
// VULN V-03: 没有检查下载者是否有权限访问这个文件
// 任何已登录用户都能猜测 filename 下载任何人的提交文件
router.get('/download/:type/:filename', requireLogin, teacherCtrl.downloadFile);

module.exports = router;