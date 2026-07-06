// src/routes/auth.js
const express  = require('express');
const router   = express.Router();
const authCtrl = require('../controllers/authController');

// GET  /login     → 显示登录页面
router.get('/login',     authCtrl.loginPage);

// POST /login     → 处理登录
router.post('/login',    authCtrl.loginPost);

// GET  /register  → 显示注册页面
router.get('/register',  authCtrl.registerPage);

// POST /register  → 处理注册
router.post('/register', authCtrl.registerPost);

// GET  /logout    → 清除 session
router.get('/logout',    authCtrl.logout);

// GET  /dashboard → 登录后的 dispatch（根据 role 决定去哪里）
router.get('/dashboard', authCtrl.dashboard);

router.get ('/change-password', authCtrl.changePasswordPage);
router.post('/change-password', authCtrl.changePasswordPost);

module.exports = router;